import { describe, it, expect, beforeEach } from 'vitest';
import { Reflector } from '@nestjs/core';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let rolesGuard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    rolesGuard = new RolesGuard(reflector);
  });

  const createMockContext = (user: any, requiredRoles?: string[]): ExecutionContext => {
    reflector.getAllAndOverride = () => requiredRoles;
    const req = { user };
    return {
      switchToHttp: () => ({
        getRequest: () => req,
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  };

  it('should allow access when no roles are specified', () => {
    const context = createMockContext({ rol: 'CLIENTE' }, undefined);
    expect(rolesGuard.canActivate(context)).toBe(true);
  });

  it('should allow access when user role matches required role', () => {
    const context = createMockContext({ rol: 'ADMINISTRADOR' }, ['ADMINISTRADOR']);
    expect(rolesGuard.canActivate(context)).toBe(true);
  });

  it('should throw ForbiddenException when user role does not match', () => {
    const context = createMockContext({ rol: 'CLIENTE' }, ['ADMINISTRADOR']);
    expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
  });
});
