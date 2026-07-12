import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { vPermission } from './composables/usePermissions'
import { vLazy } from './composables/useLazyLoad'
import './style.css'

const app = createApp(App)
app.directive('permission', vPermission)
app.directive('lazy', vLazy)
app.use(router).mount('#app')
