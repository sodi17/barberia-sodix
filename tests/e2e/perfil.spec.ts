import { test, expect } from '@playwright/test';

test.describe('Vista de Perfil - Edición de Datos Personales y Seguridad (e2e)', () => {
  const timestamp = Date.now();
  const testUser = {
    nombre: 'Cliente Perfil Test',
    email: `perfil.${timestamp}@barberia.com`,
    telefono: '+51987000111',
    password: 'PasswordOriginal123!',
  };

  test.beforeEach(async ({ page }) => {
    // Registrar e iniciar sesión previa
    await page.goto('/registro');
    await page.fill('input#nombre', testUser.nombre);
    await page.fill('input#email', testUser.email);
    await page.fill('input#telefono', testUser.telefono);
    await page.fill('input#password', testUser.password);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL('/mis-reservas', { timeout: 10000 });
  });

  test('Permite ver y actualizar los datos del perfil exitosamente', async ({ page }) => {
    await page.goto('/perfil');
    await expect(page.locator('h1')).toContainText('Mi Perfil');

    // Verificar que los datos iniciales estén cargados
    await expect(page.locator('input#nombre')).toHaveValue(testUser.nombre);
    await expect(page.locator('input#email')).toHaveValue(testUser.email);

    // Actualizar nombre completo
    const nuevoNombre = 'Cliente Perfil Editado';
    await page.fill('input#nombre', nuevoNombre);

    await page.click('button[type="submit"]');

    // Confirmar mensaje de éxito en pantalla
    await expect(page.locator('text=Perfil actualizado correctamente.')).toBeVisible();

    // Recargar página y verificar persitencia
    await page.reload();
    await expect(page.locator('input#nombre')).toHaveValue(nuevoNombre);
  });
});
