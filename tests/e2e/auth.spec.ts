import { test, expect } from '@playwright/test';

test.describe('Vistas de Autenticación - Login y Registro (e2e)', () => {
  const timestamp = Date.now();
  const testUser = {
    nombre: 'Usuario Playwright',
    email: `playwright.${timestamp}@barberia.com`,
    telefono: '+51999111222',
    password: 'PasswordSegura2026!',
  };

  test('Navegación cruzada entre Login y Registro', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('h2')).toContainText('Barbería Sodix');

    // Click en "Regístrate aquí"
    await page.click('a[href="/registro"]');
    await expect(page).toHaveURL('/registro');
    await expect(page.locator('h2')).toContainText('Crear una Cuenta');

    // Click en "Inicia sesión aquí"
    await page.click('a[href="/login"]');
    await expect(page).toHaveURL('/login');
  });

  test('Flujo completo de Registro y Auto-login', async ({ page }) => {
    await page.goto('/registro');

    await page.fill('input#nombre', testUser.nombre);
    await page.fill('input#email', testUser.email);
    await page.fill('input#telefono', testUser.telefono);
    await page.fill('input#password', testUser.password);

    await page.click('button[type="submit"]');

    // Debe redireccionar a /mis-reservas tras registro e inicio de sesión
    await expect(page).toHaveURL('/mis-reservas', { timeout: 10000 });
  });

  test('Flujo completo de Login con usuario registrado', async ({ page }) => {
    await page.goto('/login');

    await page.fill('input#email', testUser.email);
    await page.fill('input#password', testUser.password);

    await page.click('button[type="submit"]');

    // Debe redireccionar a /mis-reservas tras login exitoso
    await expect(page).toHaveURL('/mis-reservas', { timeout: 10000 });
  });

  test('Manejo de error en Login con credenciales incorrectas', async ({ page }) => {
    await page.goto('/login');

    await page.fill('input#email', testUser.email);
    await page.fill('input#password', 'ClaveTotalmenteErronea123!');

    await page.click('button[type="submit"]');

    // Debe mostrar alerta de error de credenciales
    const alert = page.locator('[role="alert"]');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('Correo o contraseña incorrectos');
  });
});
