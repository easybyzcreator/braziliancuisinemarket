import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCQm8fRGS0WkwuDJ2Ud9QfrXs_QY3BwpOk",
  authDomain: "app-brazilian-cuisine-mkt.firebaseapp.com",
  projectId: "app-brazilian-cuisine-mkt",
  storageBucket: "app-brazilian-cuisine-mkt.firebasestorage.app",
  messagingSenderId: "891835165007",
  appId: "1:891835165007:web:896459a623156e2cf7bd3a",
  measurementId: "G-KVXQLG6EYS"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const analytics = getAnalytics(app);
