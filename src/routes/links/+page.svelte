<!-- outer div: takes all the space the layout gives this page and puts the ui in the middle, with fixed padding around it. -->
<div class="flex min-h-0 flex-1 items-center justify-center p-6">
  <!-- one row with 3 columns sized 1 : 2 : 1. w-full makes the row as wide as the page allows -->
  <div class="grid w-full grid-cols-[1fr_2fr_1fr] gap-6">
    <!-- column 1 (size 1): empty for now -->
    <div class="min-w-0"></div>

    <!-- column 2 (size 2): the trains api info goes here -->
    <div class="min-w-0 rounded-lg border bg-card p-4 text-card-foreground">Trains API placeholder text</div>

    <!-- column 3 (size 1): empty for now -->
    <div class="min-w-0"></div>
  </div>
</div>