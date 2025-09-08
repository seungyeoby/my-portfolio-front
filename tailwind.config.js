import { Surface } from 'recharts';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors : {
        primary : '#fe0000',
        background : '#ffffff',
        Surface : '#f5f5f5',
        header : '#001F50',

        text : {
          DEFAULT : "#333333",
          muted : '#666666',
          inverted : '#ffffff',
        },
        border : '#E0E0E0',
        neutral : {
          100: '#F8F8F8',
          200: '#E5E5E5',
          300: '#CCCCCC',
          400: '#B2B2B2',
          500: '#999999',
          600: '#7F7F7F',
          700: '#666666',
          800: '#4C4C4C',
          900: '#333333',
        },
      },
      fontSize : {
        xs : ['1.2rem', {lineHeight: '1.5rem'}], // 12px , 15px
        sm : ['1.5rem', {lineHeight: '2.0rem'}], // 15px , 20px
        base : ['2.0rem', {lineHeight: '2.5rem'}], // 20px , 25px
        lg : ['2.5rem', {lineHeight: '3.0rem'}], // 30px , 25px
        xl : ['3.0rem', {lineHeight: '3.5em'}], // 12px , 16px
        '2xl' : ['3.5rem', {lineHeight: '4.0rem'}], // 20px , 32px
        '3xl' : ['4.5rem', {lineHeight: '5.0rem'}], // 32px , 16px
      },
      fontFamily : {
        sans: ['Pretendard-Regular', 'system-ui', 'sans-serif'],
        cafe: ['Cafe24Supermagic-Bold-v1.0', 'sans-serif'],
      },
      spacing: {
        px: '1px',
        0 : '0px',
        1:   '0.5rem',  //5px
        2:   '1rem',    //10px
        3:   '1.5rem',  //15px
        4:   '2rem',    //20px   
        6:   '3rem',    //30px
        8:   '5rem',    //50px 
        12:  '7rem',    //70px 
        16:  '10rem',  // 100px   
      },
    },
  },
  plugins: [
   require('@tailwindcss/line-clamp'),
  ],
}


