(function () {
  var d = document.documentElement;
  d.classList.add('js');
  // Заставка — один раз за сессию
  try {
    if (sessionStorage.getItem('yve-intro')) d.classList.add('no-intro');
    sessionStorage.setItem('yve-intro', '1');
  } catch (e) { d.classList.add('no-intro'); }
})();
