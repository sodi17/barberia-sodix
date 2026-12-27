import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AUTH_COOKIE_NAME } from '../auth/constants';
import { TokenService } from '../auth/token.service';
import { BarberiasRepository } from '../barberias/barberias.repository';
import { runWithTenant } from './tenant-context';

interface CacheEntry {
  id: string;
  slug: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 60_000;

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  private readonly cacheBySlug = new Map<string, CacheEntry>();
  private readonly cacheById = new Map<string, CacheEntry>();

  constructor(
    private readonly barberiasRepo: BarberiasRepository,
    private readonly tokenService: TokenService,
  ) {}

  private async resolveBySlug(slug: string): Promise<CacheEntry | null> {
    const key = slug.trim().toLowerCase();
    const cached = this.cacheBySlug.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached;

    const barberia = await this.barberiasRepo.buscarPorSlug(key);
    if (!barberia) return null;

    const entry: CacheEntry = {
      id: barberia.id,
      slug: barberia.slug,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    this.cacheBySlug.set(entry.slug, entry);
    this.cacheById.set(entry.id, entry);
    return entry;
  }

  private async resolveById(id: string): Promise<CacheEntry | null> {
    const cached = this.cacheById.get(id);
    if (cached && cached.expiresAt > Date.now()) return cached;

    const barberia = await this.barberiasRepo.buscarPorId(id);
    if (!barberia) return null;

    const entry: CacheEntry = {
      id: barberia.id,
      slug: barberia.slug,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    this.cacheBySlug.set(entry.slug, entry);
    this.cacheById.set(entry.id, entry);
    return entry;
  }

  async use(req: Request, _res: Response, next: NextFunction): Promise<void> {
    try {
      // 1. Prioridad: header explícito x-barberia-slug o query ?barberia=slug
      const headerSlug = req.headers['x-barberia-slug'];
      const querySlug = req.query?.barberia;
      const slugCandidato =
        (typeof headerSlug === 'string' && headerSlug.trim()) ||
        (typeof querySlug === 'string' && querySlug.trim()) ||
        '';

      let resolved: CacheEntry | null = null;

      // 2. Si hay cookie JWT válida con barberiaId, tiene prioridad para usuarios logueados
      const token = (req as any).cookies?.[AUTH_COOKIE_NAME];
      if (token) {
        try {
          const payload = await this.tokenService.verifyToken<{
            barberiaId?: string;
            rol?: string;
          }>(token);
          if (payload?.barberiaId && payload.rol !== 'SUPER_ADMIN') {
            resolved = await this.resolveById(payload.barberiaId);
          }
        } catch {
          // Token inválido o expirado: continuar con slug público
        }
      }

      if (!resolved && slugCandidato) {
        resolved = await this.resolveBySlug(slugCandidato);
      }

      if (!resolved) {
        resolved = await this.resolveBySlug('sodix');
      }

      if (resolved) {
        runWithTenant({ barberiaId: resolved.id, slug: resolved.slug }, () => next());
        return;
      }
    } catch {
      // No bloquear requests si aún no existe tabla barberias (ej. health check pre-migración)
    }

    next();
  }
}
