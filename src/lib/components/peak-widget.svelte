<script lang="ts">
  import { onMount } from 'svelte';
  import { peakStatus, nextChange, type PeakRule, type PeakStatus } from '#lib/peak.js';

  // the service this widget is for (Claude or DeepSeek)
  let { rule }: { rule: PeakRule } = $props();

  // the current status. null until the page is on screen, because the site is built ahead of time.
  let status: PeakStatus | null = $state(null);
  // when the status changes next, and to what (null if it never changes within a week)
  let next: { at: Date; peak: boolean } | null = $state(null);

  // e.g. "Wed 10:00", in this computer's time zone
  const nextTime = (d: Date) =>
    new Intl.DateTimeFormat('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(d);

  // check the time every 30 seconds, so the widget flips at the hour without a reload. the timer stops when the card goes away.
  onMount(() => {
    const update = () => {
      const now = new Date();
      status = peakStatus(rule, now);
      next = nextChange(rule, now);
    };
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  });
</script>

<!-- card: tinted red when peak, tinted green when off-peak -->
<div
  class="flex h-full min-w-0 flex-col justify-center gap-1 overflow-hidden rounded-2xl border p-3 {status?.peak
    ? 'border-red-500/40 bg-red-500/10 text-red-200'
    : status
      ? 'border-green-500/40 bg-green-500/10 text-green-200'
      : 'border-border bg-card text-card-foreground'}"
>
  <h2 class="font-sans text-lg font-extrabold text-foreground">{rule.name}</h2>

  {#if !status}
    <p class="text-muted-foreground">Checking...</p>
  {:else}
    <p class="text-xl font-extrabold {status.peak ? 'text-red-400' : 'text-green-400'}">
      {status.peak ? 'Peak' : 'Off-peak'}
    </p>
    <p class="text-sm">{rule.zoneLabel}: {status.weekday} {status.localTime}</p>
    {#if next}
      <!-- the next time the status changes, in this computer's own time zone -->
      <p class="text-sm">
        Next: {next.peak ? 'peak' : 'off-peak'} {nextTime(next.at)}
      </p>
    {/if}
  {/if}
</div>
