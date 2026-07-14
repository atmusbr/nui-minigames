/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Manrope",
          "ui-sans-serif",
          "system-ui",
          "sans-serif",
          '"Apple Color Emoji"',
          '"Segoe UI Emoji"',
          '"Segoe UI Symbol"',
          '"Noto Color Emoji"',
        ],
      },
      // Cores de tema como string `rgb(var(--x))` SEM <alpha-value>: o parseColor
      // do Tailwind não lê o var(), então a utility base sai limpa (`rgb(var(--main))`)
      // sem a maquinaria --tw-*-opacity — idêntico ao bundle original.
      colors: {
        main: "rgb(var(--main))",
        mainText: "rgb(var(--mainText))",
        mainHover: "rgb(var(--mainHover))",
        from: "rgb(var(--from))",
        to: "rgb(var(--to))",
        "accept-letter": "rgb(var(--accept-letter))",
        "accept-background": "rgb(var(--accept-background))",
        "reject-letter": "rgb(var(--reject-letter))",
        "reject-background": "rgb(var(--reject-background))",
      },
      backgroundImage: {
        // Gradiente diagonal (estilo "cartão").
        default:
          "linear-gradient(to bottom right, rgb(var(--from) / var(--tw-bg-opacity, 0.9)), rgb(var(--to) / var(--tw-bg-opacity, 0.9)))",
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "shadow-circle":
          "radial-gradient(circle, rgb(var(--main)), rgb(var(--main) / 0) 75%)",
        "shadow-circle-grayscale":
          "radial-gradient(circle, rgb(200 200 200), rgb(200 200 200 / 0) 75%)",
      },
      boxShadow: {
        circle: "0 0 2rem var(--tw-shadow-color)",
      },
      keyframes: {
        hammer: {
          "0%": { transform: "rotate(0) translateY(0)" },
          "50%": { transform: "rotate(-60deg) translateY(0)" },
          "100%": { transform: "rotate(0) translateY(0)" },
        },
      },
      animation: {
        hammer: "hammer 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      },
      // Borda em rem (escala com o zoom do :root font-size). border = 0.0625rem.
      borderWidth: {
        DEFAULT: "0.0625rem",
      },
      // Anel em rem (escala com o zoom do :root font-size). ring-4 = 0.25rem.
      ringWidth: {
        DEFAULT: "0.1875rem",
        0: "0",
        1: "0.0625rem",
        2: "0.125rem",
        4: "0.25rem",
        8: "0.5rem",
      },
    },
  },
  plugins: [],
};
