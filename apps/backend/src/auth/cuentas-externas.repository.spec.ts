import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CuentasExternasRepository } from './cuentas-externas.repository';

describe('CuentasExternasRepository Unit Tests', () => {
  let repository: CuentasExternasRepository;
  let dbMock: any;

  beforeEach(() => {
    dbMock = {
      selectFrom: vi.fn().mockReturnThis(),
      selectAll: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      executeTakeFirst: vi.fn(),
      insertInto: vi.fn().mockReturnThis(),
      values: vi.fn().mockReturnThis(),
      returning: vi.fn().mockReturnThis(),
      executeTakeFirstOrThrow: vi.fn(),
    };

    repository = new CuentasExternasRepository(dbMock);
  });

  it('should query cuentas_externas by proveedor and id_externo', async () => {
    const mockRow = {
      id: 'ext-1',
      usuario_id: 'usr-1',
      proveedor: 'GOOGLE',
      id_externo: 'sub-123',
    };
    dbMock.executeTakeFirst.mockResolvedValue(mockRow);

    const result = await repository.buscarPorProveedorYIdExterno('GOOGLE', 'sub-123');

    expect(dbMock.selectFrom).toHaveBeenCalledWith('cuentas_externas');
    expect(result).toEqual(mockRow);
  });

  it('should insert a new external account record', async () => {
    const mockCreated = {
      id: 'ext-1',
      usuario_id: 'usr-1',
      proveedor: 'GOOGLE',
      id_externo: 'sub-123',
      created_at: new Date(),
    };
    dbMock.executeTakeFirstOrThrow.mockResolvedValue(mockCreated);

    const result = await repository.crear({
      usuario_id: 'usr-1',
      proveedor: 'GOOGLE',
      id_externo: 'sub-123',
    });

    expect(dbMock.insertInto).toHaveBeenCalledWith('cuentas_externas');
    expect(result).toEqual(mockCreated);
  });
});
