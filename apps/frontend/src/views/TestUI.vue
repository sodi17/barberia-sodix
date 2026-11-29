<script setup lang="ts">
import Button from '@/components/ui/button/Button.vue';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import Badge from '@/components/ui/badge/Badge.vue';
import {
  Scissors,
  Calendar,
  Clock,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-vue-next';
</script>

<template>
  <div class="min-h-screen">
    <!-- SECCIÓN 1: Superficie de Marketing (Oscura) -->
    <section
      class="bg-bg-marketing text-ink-marketing p-8 md:p-12 border-b border-border-marketing"
    >
      <div class="max-w-4xl mx-auto space-y-6">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2 text-accent">
            <Scissors class="w-8 h-8" />
            <span class="font-display text-2xl tracking-widest uppercase">Barbería Sodix</span>
          </div>
          <Badge variant="secondary">Superficie Marketing</Badge>
        </div>

        <div class="space-y-2">
          <!-- Bebas Neue solo para títulos de marketing -->
          <h1 class="font-display text-5xl md:text-6xl uppercase tracking-wider text-ink-marketing">
            Estilo Vintage & Corte Tradicional
          </h1>
          <p class="font-sans text-muted-marketing text-lg">
            Experiencia premium de barbería con atención personalizada. Tipografía Bebas Neue en
            títulos de marketing.
          </p>
        </div>

        <!-- Tarjetas sobre fondo oscuro -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div class="bg-surface-marketing border border-border-marketing rounded-lg p-6 space-y-4">
            <div class="flex justify-between items-start">
              <h3 class="font-display text-2xl text-accent tracking-wide uppercase">
                Corte de Cabello Clásico
              </h3>
              <span class="font-sans font-bold text-ink-marketing tabular-nums text-xl"
                >S/ 35.00</span
              >
            </div>
            <p class="font-sans text-sm text-muted-marketing">
              Corte tradicional con tijeras y navaja, lavado con champú fortalecedor y peinado con
              pomada premium.
            </p>

            <div class="flex items-center gap-3 pt-2">
              <Button variant="default">
                <Calendar class="w-4 h-4 mr-2" />
                Reservar Cita
              </Button>
              <Button variant="secondary"> Ver Detalles </Button>
            </div>
          </div>

          <div class="bg-surface-marketing border border-border-marketing rounded-lg p-6 space-y-4">
            <div class="flex justify-between items-start">
              <h3 class="font-display text-2xl text-accent tracking-wide uppercase">
                Barba Completa con Toalla Caliente
              </h3>
              <span class="font-sans font-bold text-ink-marketing tabular-nums text-xl"
                >S/ 25.00</span
              >
            </div>
            <p class="font-sans text-sm text-muted-marketing">
              Perfilado y rebajado de barba con tratamiento de aceites esenciales y relajante ritual
              de toalla caliente.
            </p>

            <div class="flex items-center gap-3 pt-2">
              <Button variant="default">
                <Calendar class="w-4 h-4 mr-2" />
                Reservar Cita
              </Button>
              <Badge variant="secondary" class="py-1">Popular</Badge>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- SECCIÓN 2: Superficie Operativa (Clara) -->
    <section class="bg-bg-operational text-ink-operational p-8 md:p-12">
      <div class="max-w-4xl mx-auto space-y-8">
        <div class="flex items-center justify-between border-b border-border-operational pb-4">
          <div>
            <!-- Inter para interfaz operativa (NUNCA Bebas Neue acá) -->
            <h2 class="font-sans text-2xl font-bold tracking-tight text-ink-operational">
              UI Operativa (Wizard / Panel / Admin)
            </h2>
            <p class="font-sans text-sm text-muted-operational">
              Verificación visual de tokens: Vino Tinto (#7A1F2B), Dorado (#C9A24B), Verde Success
              (#3F6B4A), Rojo Danger (#C1443B)
            </p>
          </div>
          <Badge variant="outline">Superficie Operativa</Badge>
        </div>

        <!-- Muestra de componentes shadcn-vue -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card class="bg-surface-operational border-border-operational">
            <CardHeader>
              <CardTitle class="font-sans text-xl font-bold">Resumen de Reserva #R-104</CardTitle>
              <CardDescription>Wizard de Reserva - Paso 4 (Pago)</CardDescription>
            </CardHeader>
            <CardContent class="space-y-4">
              <div
                class="flex items-center justify-between text-sm py-1 border-b border-border-operational"
              >
                <span class="text-muted-operational">Servicio:</span>
                <span class="font-medium text-ink-operational">Corte de Cabello Clásico</span>
              </div>
              <div
                class="flex items-center justify-between text-sm py-1 border-b border-border-operational"
              >
                <span class="text-muted-operational">Peluquero:</span>
                <span class="font-medium text-ink-operational">Carlos Ruiz</span>
              </div>
              <div
                class="flex items-center justify-between text-sm py-1 border-b border-border-operational"
              >
                <span class="text-muted-operational">Fecha / Hora:</span>
                <span class="font-medium text-ink-operational tabular-nums flex items-center gap-1">
                  <Clock class="w-4 h-4 text-muted-operational" /> 10:30 AM (45 min)
                </span>
              </div>
              <div
                class="flex items-center justify-between text-sm py-1 border-b border-border-operational"
              >
                <span class="text-muted-operational">Monto de Abono (100%):</span>
                <span class="font-bold text-primary tabular-nums text-lg">S/ 35.00</span>
              </div>
            </CardContent>
            <CardFooter class="flex gap-3">
              <Button variant="default" class="w-full">
                <CreditCard class="w-4 h-4 mr-2" />
                Pagar con Culqi
              </Button>
              <Button variant="outline">Cancelar</Button>
            </CardFooter>
          </Card>

          <Card class="bg-surface-operational border-border-operational">
            <CardHeader>
              <CardTitle class="font-sans text-xl font-bold"
                >Estados de Reserva & Botones</CardTitle
              >
              <CardDescription>Badges de estado en Mis Reservas / Panel</CardDescription>
            </CardHeader>
            <CardContent class="space-y-6">
              <div class="space-y-2">
                <p class="text-xs font-semibold text-muted-operational uppercase tracking-wider">
                  Badges Semánticos
                </p>
                <div class="flex flex-wrap gap-2">
                  <Badge variant="success" class="flex items-center gap-1">
                    <CheckCircle2 class="w-3.5 h-3.5" /> CONFIRMADA
                  </Badge>
                  <Badge variant="secondary">PENDIENTE_PAGO</Badge>
                  <Badge variant="destructive" class="flex items-center gap-1">
                    <AlertTriangle class="w-3.5 h-3.5" /> CANCELADA
                  </Badge>
                  <Badge variant="outline">COMPLETADA</Badge>
                </div>
              </div>

              <div class="space-y-2">
                <p class="text-xs font-semibold text-muted-operational uppercase tracking-wider">
                  Variantes de Botones
                </p>
                <div class="flex flex-wrap gap-2">
                  <Button variant="default">Primary (Vino Tinto)</Button>
                  <Button variant="secondary">Secondary (Dorado)</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="destructive">Destructive</Button>
                </div>
              </div>

              <div class="p-3 rounded-md bg-bg-operational border border-border-operational">
                <p class="text-xs text-muted-operational">
                  Alineación de precios y números tabulares (<code class="font-mono"
                    >tabular-nums</code
                  >):
                </p>
                <div
                  class="font-sans tabular-nums text-sm font-semibold text-ink-operational mt-1 space-y-0.5"
                >
                  <p>10:00 AM - S/ 35.00</p>
                  <p>11:15 AM - S/ 120.50</p>
                  <p>04:30 PM - S/ 15.00</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  </div>
</template>
