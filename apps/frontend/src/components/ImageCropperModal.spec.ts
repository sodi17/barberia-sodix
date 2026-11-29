import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import ImageCropperModal from './ImageCropperModal.vue';

describe('ImageCropperModal.vue Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Does not render modal content when modelValue is false', () => {
    const wrapper = mount(ImageCropperModal, {
      props: {
        modelValue: false,
      },
    });

    expect(wrapper.find('[data-testid="image-cropper-modal"]').exists()).toBe(false);
  });

  it('2. Renders modal with title, buttons, and placeholders when modelValue is true', () => {
    const wrapper = mount(ImageCropperModal, {
      props: {
        modelValue: true,
      },
    });

    expect(wrapper.find('[data-testid="image-cropper-modal"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Encuadrar y Mover Imagen');
    expect(wrapper.find('[data-testid="placeholder-sin-imagen"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="btn-subir-archivo"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="input-url-cropper"]').exists()).toBe(true);
  });

  it('3. Emits update:modelValue with false when clicking cancel or close button', async () => {
    const wrapper = mount(ImageCropperModal, {
      props: {
        modelValue: true,
      },
    });

    await wrapper.find('[data-testid="btn-cerrar-cropper"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);

    await wrapper.find('[data-testid="btn-cancelar-cropper"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([false]);
  });

  it('4. Loads image from props.imagenInicial and displays viewport and zoom controls', async () => {
    const wrapper = mount(ImageCropperModal, {
      props: {
        modelValue: true,
        imagenInicial: 'https://images.unsplash.com/photo-test.jpg',
      },
    });

    expect(wrapper.find('[data-testid="area-visor-cropper"]').exists()).toBe(true);
    const img = wrapper.find<HTMLImageElement>('[data-testid="img-en-visor"]');
    expect(img.exists()).toBe(true);
    expect(img.attributes('src')).toBe('https://images.unsplash.com/photo-test.jpg');

    // Simulate image loaded event
    await img.trigger('load');

    // Zoom controls should now appear
    expect(wrapper.find('[data-testid="controles-zoom"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="slider-zoom-cropper"]').exists()).toBe(true);
  });

  it('5. Adjusts zoom value via slider and reset button', async () => {
    const wrapper = mount(ImageCropperModal, {
      props: {
        modelValue: true,
        imagenInicial: 'https://images.unsplash.com/photo-test.jpg',
      },
    });

    const img = wrapper.find<HTMLImageElement>('[data-testid="img-en-visor"]');
    await img.trigger('load');

    const slider = wrapper.find<HTMLInputElement>('[data-testid="slider-zoom-cropper"]');
    await slider.setValue(1.8);
    expect(slider.element.value).toBe('1.8');

    // Reset button resets zoom to 1
    await wrapper.find('[data-testid="btn-reset-cropper"]').trigger('click');
    expect(slider.element.value).toBe('1');
  });

  it('6. Loads image by pasting external URL', async () => {
    const wrapper = mount(ImageCropperModal, {
      props: {
        modelValue: true,
      },
    });

    const inputUrl = wrapper.find<HTMLInputElement>('[data-testid="input-url-cropper"]');
    await inputUrl.setValue('https://example.com/barber.webp');
    await inputUrl.trigger('keydown.enter');

    expect(wrapper.find('[data-testid="area-visor-cropper"]').exists()).toBe(true);
    const img = wrapper.find<HTMLImageElement>('[data-testid="img-en-visor"]');
    expect(img.attributes('src')).toBe('https://example.com/barber.webp');
  });
});
