// Starts the site: puts App.vue inside the #app element of index.html.
import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')
