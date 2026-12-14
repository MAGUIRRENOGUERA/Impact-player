/* Impact Player · site settings
   FORM_ENDPOINT: the URL that receives the forms (for example a Formspree form URL,
   https://formspree.io/f/xxxxxxx). Leave it empty and the forms only show the thank-you message. */
window.IP_CONFIG = {
  FORM_ENDPOINT: '/submit'
};

window.ipSend = function (form) {
  var url = (window.IP_CONFIG || {}).FORM_ENDPOINT;
  if (!url || !form || !form.elements) return;
  var data = new FormData(form);
  var role = document.querySelector('[role="radio"][aria-checked="true"]');
  if (role) data.append('profile', role.innerText.trim().split('\n')[0]);
  data.append('page', document.title);
  fetch(url, { method: 'POST', body: data, headers: { Accept: 'application/json' } }).catch(function () {});
};
