<template>
  <svg v-if="name === 'book'" viewBox="0 0 32 32" aria-hidden="true">
    <path fill="#302e55" d="M6 3h20v2h2v23H5v-2H3V6h1V4h2z"/>
    <path fill="#89caff" d="M6 5h20v16H6v1H5V6h1z"/>
    <path fill="#547ade" d="M6 6h3v15H6zm18-1h2v16h-2z"/>
    <path fill="#d4faff" d="M10 5h14v1H10zM6 7h1v13H6z"/>
    <path fill="#fffef5" d="M6 23h19v3H6v-1H5v-1h1zM12 9h10v6H12z"/>
    <path fill="#7184c9" d="M14 11h6v1h-6zm0 2h4v1h-4z"/>
    <path fill="#302e55" d="M18 22h6v9h-2v-1h-2v1h-2z"/><path fill="#ff8da7" d="M19 23h4v6h-1v-1h-2v1h-1z"/>
    <path fill="#ffc640" d="M28 10h2v2h2v2h-2v2h-2v-2h-2v-2h2z"/>
  </svg>
  <svg v-else-if="name === 'tea'" viewBox="0 0 32 32" aria-hidden="true">
    <path fill="#383054" d="M4 6h13V4h2V2h2V1h6v2h-4v2h-2v2h5v3h2v5h-3v7h-1v6h-2v2H8v-2H6v-6H5v-7H2v-5h2z"/>
    <path fill="#ffa3ba" d="M6 8h18v2H6zm-2 4h22v1H4z"/>
    <path fill="#fcf8de" d="M7 15h16v6h-1v6H8v-6H7z"/>
    <path fill="#ffb889" d="M7 17h16v4h-1v6H8v-6H7z"/>
    <path fill="#cf7763" d="M8 25h14v3H8z"/><path fill="#5c384f" d="M9 23h2v2H9zm4 3h2v2h-2zm2-4h2v2h-2zm4 3h2v2h-2z"/>
    <path fill="#fff6ea" d="M9 15h2v6H9zM6 8h7v1H6z"/><path fill="#fb6190" d="M14 16h2v1h1v-1h2v3h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1z"/>
    <path fill="#70c99f" d="M9 6V4H7V2h4v1h2v3z"/>
  </svg>
  <svg v-else-if="name === 'cap'" viewBox="0 0 32 32" aria-hidden="true">
    <path fill="#302e55" d="M14 4h4v1h3v2h4v2h4v2h2v4h-3v7h1v6h-5v-6h1v-5h-1v7h-3v2H11v-2H8v-2H6v-6H3v-1H1v-4h2V9h4V7h4V5h3z"/>
    <path fill="#a595fc" d="M14 6h4v1h3v2h4v2h3v2h-3v1h-4v2h-4v1h-3v-1h-3v-2H7v-1H4v-2h3V9h4V7h3z"/>
    <path fill="#7361bd" d="M8 17h3v1h3v1h4v-1h3v-1h1v6h-2v1H11v-2H8z"/>
    <path fill="#dcd9ff" d="M8 10h3V8h3V7h3v1h-2v2h-3v1H8zm2 8h2v4h-2z"/>
    <path fill="#ffc94c" d="M14 10h4v1h5v1h4v11h-1v4h2v-4h-2v-9h-4v-1h-5v1h-3z"/>
  </svg>
  <svg v-else-if="name === 'star'" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#363053" d="M8 0h2v2h2v4h6v4h-2v2h-2v5h-3v-2H7v2H4v-5H2v-2H0V6h6V2h2z"/>
    <path fill="#ffd65a" d="M8 3h2v3h1v1h5v2h-2v2h-1v4h-2v-2H7v2H5v-4H4V9H2V7h5V6h1z"/>
    <path fill="white" d="M6 8h2v2H6z"/>
  </svg>
  <svg v-else-if="name === 'heart'" viewBox="0 0 11 10" aria-hidden="true">
    <path fill="#44345c" d="M1 0h3v1h1v1h1V1h1V0h3v1h1v4h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V1h1z"/>
    <path fill="#ff84a7" d="M1 1h3v1h1v1h1V2h1V1h3v4H9v1H8v1H7v1H6v1H5V8H4V7H3V6H2V5H1z"/><path fill="#fff" d="M2 2h2v1H2z"/>
  </svg>
  <svg v-else-if="name === 'search'" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path fill-rule="evenodd" d="M3 0h6v1h2v2h1v6h-1v1h1v1h1v1h1v1h1v1h1v2h-3v-1h-1v-1h-1v-1h-1v-1H9v-1H8v1H3v-1H1V9H0V3h1V1h2zM3 2v1H2v6h1v1h6V9h1V3H9V2z"/>
  </svg>
  <svg v-else viewBox="0 0 14 10" fill="currentColor" aria-hidden="true"><path d="M8 0h2v2h2v2h2v2h-2v2h-2v2H8V8h2V6H0V4h10V2H8z"/></svg>
</template>

<script setup>
defineProps({ name: String })
</script>

<style scoped>
svg { shape-rendering: crispEdges; flex-shrink: 0 }
</style>
