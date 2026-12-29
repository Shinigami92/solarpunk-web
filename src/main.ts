import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './ui/App.vue';
import './ui/style.css';
import './ui/skills.css';

createApp(App).use(createPinia()).mount('#app');
