import { createApp } from "vue";
import App from "./App.vue";
import router from "@router";
import "./style.css";
import isBrowser from "@utils/isBrowser";

async function bootstrap() {
  if (import.meta.env.DEV && isBrowser()) {
    await import("./mock/browser"); // patch de fetch ativo ANTES do mount
  }
  createApp(App).use(router).mount("#app");
}

bootstrap();
