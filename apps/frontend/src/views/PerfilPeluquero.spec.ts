import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import PerfilPeluquero from './PerfilPeluquero.vue';

describe('T-056: PerfilPeluquero.vue Unit Tests (Panel del Barbero)', () => {
  const getPerfilMock = () => ({
    id: 'peluquero-uuid-1',
    nombre: 'Carlos Barbero Pro',
    email: 'carlos.barbero@sodix.com',
    telefono: '987654321',
    especialidad: 'Master Barber / Fade Specialist',
    bio: 'Más de 8 años de experiencia en cortes de caballero, barbas y perfilados.',
    fotoUrl: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9',
  });

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('1. Renders professional profile form with loaded data and real-time preview', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => getPerfilMock(),
      }),
    );

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="titulo-perfil-peluquero"]').text()).toBe('Mi Perfil Profesional');
    expect(wrapper.find('[data-testid="perfil-nombre-estatico"]').text()).toBe('Carlos Barbero Pro');
    expect(wrapper.find('[data-testid="perfil-email-estatico"]').text()).toBe('carlos.barbero@sodix.com');

    // Inputs poblados
    const inputEsp = wrapper.find<HTMLInputElement>('[data-testid="input-especialidad"]');
    const inputBio = wrapper.find<HTMLTextAreaElement>('[data-testid="input-bio"]');
    const inputFoto = wrapper.find<HTMLInputElement>('[data-testid="input-foto-url"]');

    expect(inputEsp.element.value).toBe('Master Barber / Fade Specialist');
    expect(inputBio.element.value).toContain('Más de 8 años de experiencia');
    expect(inputFoto.element.value).toBe('https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9');

    // Preview
    expect(wrapper.find('[data-testid="preview-nombre"]').text()).toBe('Carlos Barbero Pro');
    expect(wrapper.find('[data-testid="preview-especialidad"]').text()).toBe('Master Barber / Fade Specialist');
    expect(wrapper.find('[data-testid="preview-bio"]').text()).toContain('Más de 8 años de experiencia');
    expect(wrapper.find('[data-testid="preview-foto-img"]').exists()).toBe(true);
  });

  it('2. Submits form via PATCH /api/panel/perfil and displays success toast', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PATCH') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'peluquero-uuid-1',
            nombre: 'Carlos Barbero Pro',
            email: 'carlos.barbero@sodix.com',
            telefono: '987654321',
            especialidad: 'Master Barber / Experto en Barbas',
            bio: 'Nueva biografía actualizada.',
            fotoUrl: 'https://images.unsplash.com/photo-nuevo.jpg',
            mensaje: 'Perfil profesional actualizado exitosamente.',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => getPerfilMock(),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Modificar valores
    await wrapper.find('[data-testid="input-especialidad"]').setValue('Master Barber / Experto en Barbas');
    await wrapper.find('[data-testid="input-bio"]').setValue('Nueva biografía actualizada.');
    await wrapper.find('[data-testid="input-foto-url"]').setValue('https://images.unsplash.com/photo-nuevo.jpg');

    // Enviar
    await wrapper.find('[data-testid="form-perfil-peluquero"]').trigger('submit.prevent');
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/perfil',
      expect.objectContaining({
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          especialidad: 'Master Barber / Experto en Barbas',
          bio: 'Nueva biografía actualizada.',
          fotoUrl: 'https://images.unsplash.com/photo-nuevo.jpg',
        }),
      }),
    );

    expect(wrapper.find('[data-testid="toast-notificacion"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('actualizado exitosamente');
  });

  it('3. Renders fallback avatar initials when fotoUrl is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ...getPerfilMock(),
          fotoUrl: null,
        }),
      }),
    );

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="preview-foto-img"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="preview-avatar-fallback"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="preview-avatar-fallback"]').text()).toBe('CB');
  });

  it('4. Restablecer button reverts inputs to currently saved profile values', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => getPerfilMock(),
      }),
    );

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    await wrapper.find('[data-testid="input-especialidad"]').setValue('Texto temporal modificado');
    expect(wrapper.find<HTMLInputElement>('[data-testid="input-especialidad"]').element.value).toBe('Texto temporal modificado');

    await wrapper.find('[data-testid="btn-cancelar-perfil"]').trigger('click');
    await flushPromises();

    expect(wrapper.find<HTMLInputElement>('[data-testid="input-especialidad"]').element.value).toBe('Master Barber / Fade Specialist');
  });

  it('5. Renders error state when endpoint returns 403 Forbidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ error: { message: 'Acceso denegado' } }),
      }),
    );

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    expect(wrapper.find('[data-testid="estado-error-perfil"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="estado-error-perfil"]').text()).toContain('No tienes permiso');
  });

  it('6. Opens cropper modal when clicking cropper button and updates fotoUrl on aplicar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => getPerfilMock(),
      }),
    );

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    // Verify trigger buttons exist
    const btnAbrir = wrapper.find('[data-testid="btn-abrir-cropper"]');
    expect(btnAbrir.exists()).toBe(true);

    const btnSubir = wrapper.find('[data-testid="btn-subir-encuadrar-foto"]');
    expect(btnSubir.exists()).toBe(true);

    // Click trigger to open modal
    await btnAbrir.trigger('click');
    expect(wrapper.findComponent({ name: 'ImageCropperModal' }).props('modelValue')).toBe(true);

    // Simulate modal applying cropped image data URL
    const testDataUrl = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAQAcJaQAA3AA/v39gAA=';
    await wrapper.findComponent({ name: 'ImageCropperModal' }).vm.$emit('aplicar', testDataUrl);
    await flushPromises();

    // Verify form.fotoUrl was updated
    expect(wrapper.find<HTMLInputElement>('[data-testid="input-foto-url"]').element.value).toBe(testDataUrl);
    expect(wrapper.find('[data-testid="toast-notificacion"]').text()).toContain('Foto ajustada correctamente');
  });

  it('7. Allows saving profile with cropped Data URL (data:image/...)', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string, opts?: any) => {
      if (opts?.method === 'PATCH') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            id: 'peluquero-uuid-1',
            nombre: 'Carlos Barbero Pro',
            email: 'carlos.barbero@sodix.com',
            especialidad: 'Master Barber / Fade Specialist',
            bio: 'Bio con foto recortada',
            fotoUrl: 'data:image/webp;base64,DATA_URL_TEST',
            mensaje: 'Perfil profesional actualizado exitosamente.',
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => getPerfilMock(),
      });
    });

    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mount(PerfilPeluquero, {
      global: {
        stubs: {
          AppHeader: { template: '<header></header>' },
          RouterLink: { template: '<a><slot /></a>' },
        },
      },
    });

    await flushPromises();

    const dataUrl = 'data:image/webp;base64,DATA_URL_TEST';
    await wrapper.find('[data-testid="input-foto-url"]').setValue(dataUrl);

    await wrapper.find('[data-testid="form-perfil-peluquero"]').trigger('submit.prevent');
    await flushPromises();

    // Ensure error message was not triggered
    expect(wrapper.find('[data-testid="error-formulario"]').exists()).toBe(false);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/panel/perfil',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          especialidad: 'Master Barber / Fade Specialist',
          bio: 'Más de 8 años de experiencia en cortes de caballero, barbas y perfilados.',
          fotoUrl: dataUrl,
        }),
      }),
    );
  });
});

