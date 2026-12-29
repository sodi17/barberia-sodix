<template>
  <AdminLayout>
    <div class="p-4 sm:p-8 max-w-4xl mx-auto space-y-8 w-full">
      <div class="border-b border-border-marketing/60 pb-5">
        <h1 class="font-display text-2xl sm:text-3xl tracking-wide text-ink-marketing font-bold uppercase flex items-center gap-2.5">
          <Store class="w-7 h-7 text-accent" />
          <span>Mi Barbería y Pagos</span>
        </h1>
        <p class="text-sm text-muted-marketing mt-1">
          Personaliza el nombre, color, datos de contacto y tus propias credenciales de Culqi.
        </p>
      </div>

      <div v-if="cargando" class="p-8 text-center text-sm text-muted-marketing">
        Cargando datos de tu barbería...
      </div>

      <template v-else-if="barberia">
        <div class="p-4 rounded-2xl bg-surface-marketing border border-border-marketing flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="text-[11px] uppercase font-bold tracking-wider text-muted-marketing block">Enlace público de tu barbería</span>
            <span class="font-mono text-sm text-accent font-bold">/b/{{ barberia.slug }}</span>
          </div>
          <a
            :href="`/b/${barberia.slug}`"
            target="_blank"
            class="px-4 py-2 rounded-xl bg-bg-marketing border border-border-marketing text-xs font-bold text-ink-marketing hover:bg-white/5"
          >
            Abrir página pública
          </a>
        </div>

        <!-- Identidad Visual -->
        <form @submit.prevent="guardarIdentidad" class="bg-surface-marketing border border-border-marketing rounded-2xl p-6 space-y-5">
          <h2 class="text-base font-bold text-ink-marketing border-b border-border-marketing/60 pb-3">
            Identidad y Contacto
          </h2>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Nombre comercial</label>
              <input
                v-model="formIdentidad.nombre"
                type="text"
                required
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-sm text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>

            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Color principal</label>
              <div class="flex items-center gap-2">
                <input
                  v-model="formIdentidad.colorAcento"
                  type="color"
                  class="h-10 w-12 rounded-lg border border-border-marketing bg-bg-marketing cursor-pointer"
                />
                <input
                  v-model="formIdentidad.colorAcento"
                  type="text"
                  class="flex-1 rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-sm font-mono text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Correo de contacto (Reply-To)</label>
              <input
                v-model="formIdentidad.emailContacto"
                type="email"
                placeholder="contacto@tubarberia.com"
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-sm text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>

            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Teléfono / WhatsApp</label>
              <input
                v-model="formIdentidad.telefono"
                type="text"
                placeholder="987654321"
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-sm font-mono text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-xs font-bold text-ink-marketing block">Dirección del local</label>
            <input
              v-model="formIdentidad.direccion"
              type="text"
              placeholder="Av. Principal 123, Lima"
              class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-sm text-ink-marketing focus:outline-none focus:border-accent"
            />
          </div>

          <div v-if="msgIdentidad" class="p-3 rounded-xl text-xs font-semibold" :class="errIdentidad ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'">
            {{ msgIdentidad }}
          </div>

          <div class="flex justify-end">
            <button
              type="submit"
              :disabled="guardandoIdentidad"
              class="px-5 py-2.5 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
            >
              {{ guardandoIdentidad ? 'Guardando...' : 'Guardar Identidad' }}
            </button>
          </div>
        </form>

        <!-- Credenciales Culqi -->
        <form @submit.prevent="guardarCulqi" class="bg-surface-marketing border border-border-marketing rounded-2xl p-6 space-y-5">
          <div class="border-b border-border-marketing/60 pb-3">
            <h2 class="text-base font-bold text-ink-marketing">Pasarela de Pagos (Culqi propio)</h2>
            <p class="text-xs text-muted-marketing mt-1">
              Las llaves secretas se almacenan cifradas (AES-256-GCM). Deja en blanco un campo secreto si no deseas cambiarlo.
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Culqi Public Key</label>
              <input
                v-model="formCulqi.culqiPublicKey"
                type="text"
                placeholder="pk_test_... o pk_live_..."
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>

            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">
                Culqi Secret Key
                <span v-if="barberia.tieneCulqiSecretKey" class="text-emerald-400 font-normal ml-1">(configurada)</span>
              </label>
              <input
                v-model="formCulqi.culqiSecretKey"
                type="password"
                placeholder="sk_test_... o sk_live_..."
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>

            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">
                Webhook Secret
                <span v-if="barberia.tieneCulqiWebhookSecret" class="text-emerald-400 font-normal ml-1">(configurado)</span>
              </label>
              <input
                v-model="formCulqi.culqiWebhookSecret"
                type="password"
                placeholder="whsec_..."
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>

            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Webhook Username</label>
              <input
                v-model="formCulqi.culqiWebhookUsername"
                type="text"
                placeholder="usuario_webhook"
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div v-if="msgCulqi" class="p-3 rounded-xl text-xs font-semibold" :class="errCulqi ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'">
            {{ msgCulqi }}
          </div>

          <div v-if="msgValidacionCulqi" class="p-3 rounded-xl text-xs font-semibold" :class="errValidacionCulqi ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'">
            {{ msgValidacionCulqi }}
          </div>

          <div class="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              @click="validarCulqi"
              :disabled="validandoCulqi"
              class="px-4 py-2.5 rounded-xl bg-bg-marketing border border-border-marketing text-ink-marketing font-bold text-xs hover:bg-white/5 disabled:opacity-50 cursor-pointer"
            >
              {{ validandoCulqi ? 'Validando...' : 'Validar llaves de Culqi' }}
            </button>
            <button
              type="submit"
              :disabled="guardandoCulqi"
              class="px-5 py-2.5 rounded-xl bg-emerald-500 text-bg-marketing font-bold text-xs hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {{ guardandoCulqi ? 'Guardando...' : 'Guardar Credenciales Culqi' }}
            </button>
          </div>
        </form>

        <!-- Correo de Notificaciones (Brevo API / SMTP propio) y Formato de Boleta -->
        <form @submit.prevent="guardarSmtp" class="bg-surface-marketing border border-border-marketing rounded-2xl p-6 space-y-5">
          <div class="border-b border-border-marketing/60 pb-3">
            <h2 class="text-base font-bold text-ink-marketing">Correo de Notificaciones y Formato de Boleta</h2>
            <p class="text-xs text-muted-marketing mt-1">
              Configura tu propia <strong>API Key de Brevo</strong> (recomendado para producción gratuita: 300 correos/día por HTTPS) o tu SMTP propio. Las claves se guardan cifradas (AES-256-GCM).
            </p>
          </div>

          <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-300">Brevo API Key (Recomendado — HTTPS)</h3>
              <span v-if="barberia.tieneBrevoApiKey" class="text-[11px] font-semibold text-emerald-400">Configurada</span>
            </div>
            <p class="text-[11px] text-muted-marketing">
              Crea tu cuenta gratis en Brevo, verifica tu correo en <em>Senders</em> y pega aquí tu clave API (empieza por <code>xkeysib-...</code>). Si se configura, se usará Brevo automáticamente en lugar de SMTP.
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">
                  Brevo API Key
                  <span v-if="barberia.tieneBrevoApiKey" class="text-emerald-400 font-normal ml-1">(configurada)</span>
                </label>
                <input
                  v-model="formSmtp.brevoApiKey"
                  type="password"
                  placeholder="xkeysib-... (dejar vacío para mantener la actual)"
                  class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">Nombre y correo remitente (From)</label>
                <input
                  v-model="formSmtp.emailFrom"
                  type="text"
                  placeholder="Barbería Reyes <tucorreo@gmail.com>"
                  class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label class="text-xs font-bold text-ink-marketing block">Formato de boleta / correo</label>
              <select
                v-model="formSmtp.plantillaEmail"
                class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs text-ink-marketing focus:outline-none focus:border-accent"
              >
                <option value="default">Clásico completo (por defecto)</option>
                <option value="compacto">Compacto minimalista</option>
              </select>
            </div>
          </div>

          <details class="rounded-xl border border-border-marketing/60 bg-bg-marketing/40 p-4">
            <summary class="text-xs font-bold text-muted-marketing cursor-pointer select-none">
              Configuración SMTP clásica (opcional — solo para local o servidores que permitan puertos 465/587)
            </summary>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">Servidor SMTP (Host)</label>
                <input
                  v-model="formSmtp.smtpHost"
                  type="text"
                  placeholder="smtp.gmail.com"
                  class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">Puerto SMTP</label>
                <input
                  v-model.number="formSmtp.smtpPort"
                  type="number"
                  min="1"
                  max="65535"
                  placeholder="465"
                  class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">Correo remitente (SMTP User)</label>
                <input
                  v-model="formSmtp.smtpUser"
                  type="email"
                  placeholder="ventas@tubarberia.com"
                  class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>

              <div class="space-y-1.5">
                <label class="text-xs font-bold text-ink-marketing block">
                  Contraseña SMTP / Clave de aplicación
                  <span v-if="barberia.tieneSmtpPass" class="text-emerald-400 font-normal ml-1">(configurada)</span>
                </label>
                <input
                  v-model="formSmtp.smtpPass"
                  type="password"
                  placeholder="Dejar vacío para mantener la actual"
                  class="w-full rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2.5 text-xs font-mono text-ink-marketing focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <label class="flex items-center gap-2 text-xs text-ink-marketing cursor-pointer mt-4">
              <input type="checkbox" v-model="formSmtp.smtpSecure" class="rounded accent-accent" />
              <span>Usar conexión segura SSL (activar para puerto 465, desactivar para 587)</span>
            </label>
          </details>

          <div v-if="msgSmtp" class="p-3 rounded-xl text-xs font-semibold" :class="errSmtp ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'">
            {{ msgSmtp }}
          </div>

          <div class="flex justify-end">
            <button
              type="submit"
              :disabled="guardandoSmtp"
              class="px-5 py-2.5 rounded-xl bg-accent text-bg-marketing font-bold text-xs hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
            >
              {{ guardandoSmtp ? 'Guardando...' : 'Guardar Configuración de Correo' }}
            </button>
          </div>

          <!-- Venta de prueba para validar boleta y SMTP -->
          <div class="pt-4 border-t border-border-marketing/60 space-y-3">
            <div>
              <h3 class="text-xs font-bold uppercase tracking-wider text-ink-marketing">Probar correo y formato de boleta</h3>
              <p class="text-[11px] text-muted-marketing mt-0.5">
                Envía una venta de prueba ficticia (S/ 35.00) usando tu Brevo API Key o SMTP y la plantilla guardados. No registra ningún cobro ni reserva real.
              </p>
            </div>
            <div class="flex flex-col sm:flex-row gap-2.5">
              <input
                v-model="emailPruebaDestino"
                type="email"
                placeholder="Correo donde recibir la prueba (opcional)"
                class="flex-1 rounded-xl border border-border-marketing bg-bg-marketing px-3.5 py-2 text-xs text-ink-marketing focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                @click="enviarVentaPrueba"
                :disabled="enviandoPrueba"
                class="px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs disabled:opacity-50 cursor-pointer shrink-0"
              >
                {{ enviandoPrueba ? 'Enviando prueba...' : 'Enviar venta de prueba' }}
              </button>
            </div>
            <div v-if="msgPruebaEmail" class="p-3 rounded-xl text-xs font-semibold" :class="errPruebaEmail ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'">
              {{ msgPruebaEmail }}
            </div>
          </div>
        </form>
      </template>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { Store } from 'lucide-vue-next';
import AdminLayout from '../components/AdminLayout.vue';
import { useTenantStore } from '../stores/tenant';
import type { BarberiaAdminDto } from '@barberia-sodix/shared';

const tenantStore = useTenantStore();
const cargando = ref(true);
const barberia = ref<BarberiaAdminDto | null>(null);

const formIdentidad = ref({
  nombre: '',
  colorAcento: '#C8A252',
  emailContacto: '',
  telefono: '',
  direccion: '',
});
const guardandoIdentidad = ref(false);
const msgIdentidad = ref('');
const errIdentidad = ref(false);

const formCulqi = ref({
  culqiPublicKey: '',
  culqiSecretKey: '',
  culqiWebhookSecret: '',
  culqiWebhookUsername: '',
});
const guardandoCulqi = ref(false);
const msgCulqi = ref('');
const errCulqi = ref(false);

const validandoCulqi = ref(false);
const msgValidacionCulqi = ref('');
const errValidacionCulqi = ref(false);

const emailPruebaDestino = ref('');
const enviandoPrueba = ref(false);
const msgPruebaEmail = ref('');
const errPruebaEmail = ref(false);

const formSmtp = ref({
  smtpHost: '',
  smtpPort: 465,
  smtpSecure: true,
  smtpUser: '',
  smtpPass: '',
  brevoApiKey: '',
  emailFrom: '',
  plantillaEmail: 'default',
});
const guardandoSmtp = ref(false);
const msgSmtp = ref('');
const errSmtp = ref(false);

async function cargarBarberia() {
  cargando.value = true;
  try {
    const res = await fetch('/api/admin/barberia');
    if (res.ok) {
      const data: BarberiaAdminDto = await res.json();
      barberia.value = data;
      formIdentidad.value = {
        nombre: data.nombre,
        colorAcento: data.colorAcento || '#C8A252',
        emailContacto: data.emailContacto || '',
        telefono: data.telefono || '',
        direccion: data.direccion || '',
      };
      formCulqi.value.culqiPublicKey = data.culqiPublicKey || '';
      formCulqi.value.culqiWebhookUsername = data.culqiWebhookUsername || '';
      formSmtp.value.smtpHost = data.smtpHost || '';
      formSmtp.value.smtpPort = data.smtpPort || 465;
      formSmtp.value.smtpSecure = data.smtpSecure ?? true;
      formSmtp.value.smtpUser = data.smtpUser || '';
      formSmtp.value.emailFrom = data.emailFrom || '';
      formSmtp.value.plantillaEmail = data.plantillaEmail || 'default';
    }
  } finally {
    cargando.value = false;
  }
}

async function guardarIdentidad() {
  guardandoIdentidad.value = true;
  msgIdentidad.value = '';
  errIdentidad.value = false;
  try {
    const res = await fetch('/api/admin/barberia', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formIdentidad.value),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al guardar identidad.');
    barberia.value = data;
    tenantStore.barberia = data;
    msgIdentidad.value = 'Identidad de tu barbería actualizada correctamente.';
  } catch (err: any) {
    errIdentidad.value = true;
    msgIdentidad.value = err?.message || 'Error al guardar.';
  } finally {
    guardandoIdentidad.value = false;
  }
}

async function guardarCulqi() {
  guardandoCulqi.value = true;
  msgCulqi.value = '';
  errCulqi.value = false;
  try {
    const payload: Record<string, string> = {};
    if (formCulqi.value.culqiPublicKey.trim()) payload.culqiPublicKey = formCulqi.value.culqiPublicKey.trim();
    if (formCulqi.value.culqiSecretKey.trim()) payload.culqiSecretKey = formCulqi.value.culqiSecretKey.trim();
    if (formCulqi.value.culqiWebhookSecret.trim()) payload.culqiWebhookSecret = formCulqi.value.culqiWebhookSecret.trim();
    if (formCulqi.value.culqiWebhookUsername.trim()) payload.culqiWebhookUsername = formCulqi.value.culqiWebhookUsername.trim();

    const res = await fetch('/api/admin/barberia/culqi', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al guardar credenciales.');
    barberia.value = data;
    formCulqi.value.culqiSecretKey = '';
    formCulqi.value.culqiWebhookSecret = '';
    msgCulqi.value = 'Credenciales Culqi guardadas de forma segura.';
  } catch (err: any) {
    errCulqi.value = true;
    msgCulqi.value = err?.message || 'Error al guardar credenciales.';
  } finally {
    guardandoCulqi.value = false;
  }
}

async function guardarSmtp() {
  guardandoSmtp.value = true;
  msgSmtp.value = '';
  errSmtp.value = false;
  try {
    const payload: Record<string, any> = {
      smtpHost: formSmtp.value.smtpHost.trim() || null,
      smtpPort: formSmtp.value.smtpPort || null,
      smtpSecure: formSmtp.value.smtpSecure,
      smtpUser: formSmtp.value.smtpUser.trim() || null,
      emailFrom: formSmtp.value.emailFrom.trim() || null,
      plantillaEmail: formSmtp.value.plantillaEmail || 'default',
    };
    if (formSmtp.value.smtpPass.trim()) {
      payload.smtpPass = formSmtp.value.smtpPass.trim();
    }
    if (formSmtp.value.brevoApiKey.trim()) {
      payload.brevoApiKey = formSmtp.value.brevoApiKey.trim();
    }

    const res = await fetch('/api/admin/barberia/smtp', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al guardar configuración de correo.');
    barberia.value = data;
    formSmtp.value.smtpPass = '';
    formSmtp.value.brevoApiKey = '';
    msgSmtp.value = 'Configuración de correo y boleta guardada correctamente.';
  } catch (err: any) {
    errSmtp.value = true;
    msgSmtp.value = err?.message || 'Error al guardar configuración de correo.';
  } finally {
    guardandoSmtp.value = false;
  }
}

async function validarCulqi() {
  validandoCulqi.value = true;
  msgValidacionCulqi.value = '';
  errValidacionCulqi.value = false;
  try {
    const res = await fetch('/api/admin/barberia/culqi/validar', {
      method: 'POST',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al validar llaves de Culqi.');
    errValidacionCulqi.value = !data?.valido;
    msgValidacionCulqi.value = data?.mensaje || 'Validación completada.';
  } catch (err: any) {
    errValidacionCulqi.value = true;
    msgValidacionCulqi.value = err?.message || 'No se pudo validar las llaves de Culqi.';
  } finally {
    validandoCulqi.value = false;
  }
}

async function enviarVentaPrueba() {
  enviandoPrueba.value = true;
  msgPruebaEmail.value = '';
  errPruebaEmail.value = false;
  try {
    const res = await fetch('/api/admin/barberia/smtp/probar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emailDestino: emailPruebaDestino.value.trim() || undefined,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || 'Error al enviar venta de prueba.');
    errPruebaEmail.value = !data?.ok;
    msgPruebaEmail.value = data?.mensaje || 'Proceso completado.';
  } catch (err: any) {
    errPruebaEmail.value = true;
    msgPruebaEmail.value = err?.message || 'No se pudo enviar el correo de prueba.';
  } finally {
    enviandoPrueba.value = false;
  }
}

onMounted(cargarBarberia);
</script>
