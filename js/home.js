import { initReveal } from './reveal.js';
import { initBookingForm } from './booking-form.js';
import { initQuotes } from './quotes.js';

initReveal();
initQuotes();
initBookingForm(document.getElementById('booking-form'));
