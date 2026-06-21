import { createRouter, createWebHashHistory } from "vue-router";

import Home from "@views/Home.vue";
import Hammer from "@views/Hammer.vue";
import Sewing from "@views/Sewing.vue";

const routes = [
  { path: "/", name: "Home", component: Home },
  { path: "/Hammer", name: "Hammer", component: Hammer },
  { path: "/Sewing", name: "Sewing", component: Sewing },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;
