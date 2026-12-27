import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import Home from '../views/Home.vue';
import Login from '../views/Login.vue';
import Registro from '../views/Registro.vue';
import Perfil from '../views/Perfil.vue';
import Servicios from '../views/Servicios.vue';
import Peluqueros from '../views/Peluqueros.vue';
import Reservar from '../views/Reservar.vue';
import MisReservas from '../views/MisReservas.vue';
import ReservaDetalle from '../views/ReservaDetalle.vue';
import Agenda from '../views/Agenda.vue';
import PerfilPeluquero from '../views/PerfilPeluquero.vue';
import AdminServicios from '../views/AdminServicios.vue';
import AdminEmpleados from '../views/AdminEmpleados.vue';
import AdminExcepciones from '../views/AdminExcepciones.vue';
import AdminCalendario from '../views/AdminCalendario.vue';
import AdminReservas from '../views/AdminReservas.vue';
import AdminClientes from '../views/AdminClientes.vue';
import AdminReportes from '../views/AdminReportes.vue';
import AdminConfiguracion from '../views/AdminConfiguracion.vue';
import AdminCaja from '../views/AdminCaja.vue';
import AdminBarberia from '../views/AdminBarberia.vue';
import SuperAdminBarberias from '../views/SuperAdminBarberias.vue';
import { useTenantStore } from '../stores/tenant';

const PlaceholderView = {
  template: '<div class="p-8 text-center"><h1 class="text-2xl font-bold">Vista en construcción</h1></div>',
};

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, _from, savedPosition) {
    if (to.hash) {
      return {
        el: to.hash,
        top: 104,
        behavior: 'auto',
      };
    }
    if (savedPosition) {
      return savedPosition;
    }
    return { top: 0 };
  },
  routes: [
    {
      path: '/',
      name: 'home',
      component: Home,
    },
    {
      path: '/servicios',
      name: 'servicios',
      component: Servicios,
    },
    {
      path: '/peluqueros',
      name: 'peluqueros',
      component: Peluqueros,
    },
    {
      path: '/login',
      name: 'login',
      component: Login,
      meta: { guestOnly: true },
    },
    {
      path: '/registro',
      name: 'registro',
      component: Registro,
      meta: { guestOnly: true },
    },
    {
      path: '/reservar',
      name: 'reservar',
      component: Reservar,
    },
    {
      path: '/perfil',
      name: 'perfil',
      component: Perfil,
      meta: { requiresAuth: true },
    },
    {
      path: '/mis-reservas',
      name: 'mis-reservas',
      component: MisReservas,
      meta: { requiresAuth: true, roles: ['CLIENTE'] },
    },
    {
      path: '/reservas/:id',
      name: 'reserva-detalle',
      component: ReservaDetalle,
      meta: { requiresAuth: true, roles: ['CLIENTE'] },
    },
    {
      path: '/panel/agenda',
      name: 'panel-agenda',
      component: Agenda,
      meta: { requiresAuth: true, roles: ['PELUQUERO'] },
    },
    {
      path: '/panel/perfil',
      name: 'panel-perfil',
      component: PerfilPeluquero,
      meta: { requiresAuth: true, roles: ['PELUQUERO'] },
    },
    {
      path: '/admin/servicios',
      name: 'admin-servicios',
      component: AdminServicios,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/empleados',
      name: 'admin-empleados',
      component: AdminEmpleados,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/excepciones',
      name: 'admin-excepciones',
      component: AdminExcepciones,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/calendario',
      name: 'admin-calendario',
      component: AdminCalendario,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/reservas',
      name: 'admin-reservas',
      component: AdminReservas,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/clientes',
      name: 'admin-clientes',
      component: AdminClientes,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/reportes',
      name: 'admin-reportes',
      component: AdminReportes,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/caja',
      name: 'admin-caja',
      component: AdminCaja,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/configuracion',
      name: 'admin-configuracion',
      component: AdminConfiguracion,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/admin/barberia',
      name: 'admin-barberia',
      component: AdminBarberia,
      meta: { requiresAuth: true, roles: ['ADMINISTRADOR', 'SUPER_ADMIN'] },
    },
    {
      path: '/superadmin',
      name: 'superadmin-barberias',
      component: SuperAdminBarberias,
      meta: { requiresAuth: true, roles: ['SUPER_ADMIN'] },
    },
    // Rutas Multi-tenant SaaS por slug (/b/:slug)
    { path: '/b/:slug', name: 'tenant-home', component: Home },
    { path: '/b/:slug/servicios', name: 'tenant-servicios', component: Servicios },
    { path: '/b/:slug/peluqueros', name: 'tenant-peluqueros', component: Peluqueros },
    { path: '/b/:slug/reservar', name: 'tenant-reservar', component: Reservar },
    { path: '/b/:slug/login', name: 'tenant-login', component: Login, meta: { guestOnly: true } },
    { path: '/b/:slug/registro', name: 'tenant-registro', component: Registro, meta: { guestOnly: true } },
  ],
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  const tenantStore = useTenantStore();

  const slugParam = typeof to.params.slug === 'string' ? to.params.slug : null;
  if (slugParam) {
    await tenantStore.cargarPorSlug(slugParam);
  } else if (!tenantStore.ultimoSlugCargado) {
    // En rutas raíz mantiene 'sodix' por defecto sin bloquear si aún no migró
    tenantStore.cargarPorSlug('sodix').catch(() => {});
  }

  if (!authStore.initialized) {
    await authStore.fetchPerfil();
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    const rol = authStore.userRol;
    if (rol === 'SUPER_ADMIN') return '/superadmin';
    if (rol === 'ADMINISTRADOR') return '/admin/servicios';
    if (rol === 'PELUQUERO') return '/panel/agenda';
    return '/';
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }

  if (to.meta.roles && Array.isArray(to.meta.roles) && authStore.userRol) {
    if (!to.meta.roles.includes(authStore.userRol)) {
      if (authStore.userRol === 'SUPER_ADMIN') return '/superadmin';
      if (authStore.userRol === 'ADMINISTRADOR') return '/admin/servicios';
      if (authStore.userRol === 'PELUQUERO') return '/panel/agenda';
      return '/';
    }
  }
});

export default router;
