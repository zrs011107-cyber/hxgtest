<template>
  <header v-if="$route.name !== 'match-girl'">
    <nav aria-label="主导航">
      <RouterLink to="/">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
        </svg>
        首页
      </RouterLink>
      <RouterLink to="/new-page">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" />
        </svg>
        新页面
      </RouterLink>
    </nav>
  </header>

  <RouterView />
</template>

<style scoped>
header {
  border-bottom: 1px solid var(--color-border);
}

nav {
  display: flex;
  gap: 2rem;
}

nav a {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 4rem;
  border-bottom: 3px solid transparent;
  color: var(--color-heading);
  text-decoration: none;
  font-weight: 500;
}

nav a:hover,
nav a[aria-current='page'] {
  color: var(--menu-accent, #007a55);
}

nav a[aria-current='page'] {
  border-bottom-color: currentColor;
}

@media (prefers-color-scheme: dark) {
  nav {
    --menu-accent: #42d392;
  }
}

svg {
  width: 1.125rem;
  height: 1.125rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linejoin: round;
}
</style>
