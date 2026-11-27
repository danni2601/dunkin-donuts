'use strict';

const $ = selector => document.querySelector(selector);
const money = amount => new Intl.NumberFormat('es-MX', {style:'currency',currency:'MXN',maximumFractionDigits:2,minimumFractionDigits:2}).format(amount);
const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
const image = (id, alt = '', lazy = true) => '<img src="assets/' + id + '.webp" alt="' + escapeHtml(alt) + '"' + (lazy ? ' loading="lazy"' : '') + ' decoding="async">';
const lookup = id => products.find(product => product.id === id);
const detail = $('#dialog');
const viewport = $('#viewport');
const screens = [...document.querySelectorAll('[data-screen]')];
const body = $('#dialog-body');

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('dunkin-' + key)) ?? fallback; }
  catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem('dunkin-' + key, JSON.stringify(value)); }
  catch { flash('El navegador no pudo guardar los cambios para la próxima visita.'); }
}

let cart = read('cart', []);
let favorites = new Set(read('favorites', []));
let profile = read('profile', {});
let lastOrder = read('last-order', null);
let method = read('method', 'pickup');
let coupon = read('coupon', '');
let branch = read('branch', '');
let category = 'Todos';
let onlyFavorites = false;
let toastTimer;
let currentView;
let activeRoute = '';
let receipt;
const pages = new Set(['inicio','menu','favoritos','promos','sucursales','info']);
const screenRoutes = {account:'cuenta', cart:'carrito', checkout:'pedido', confirmed:'confirmacion', privacy:'privacidad', terms:'terminos'};
const route = () => location.hash.slice(1) || 'inicio';

function go(next, replace = false) {
  if (route() !== next) history[replace ? 'replaceState' : 'pushState'](null,'','#' + next);
  renderRoute();
}

function activate(screen, tab, resetScroll) {
  screens.forEach(node => { node.hidden = node.dataset.screen !== screen; });
  document.querySelectorAll('.mobile-bar a').forEach(link => {
    if (link.hash === '#' + tab) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  if (resetScroll) viewport.scrollTop = 0;
}

function renderRoute() {
  const next = route();
  if (next === activeRoute) return;
  const origin = activeRoute;
  currentView = null;
  activeRoute = next;
  setNavigation(false);

  if (pages.has(next)) {
    currentView = null;
    if (next === 'favoritos') resetMenu(true);
    if (next === 'menu' && (origin === 'favoritos' || onlyFavorites)) resetMenu();
    const screen = next === 'favoritos' ? 'menu' : next;
    activate(screen,screen,true);
    const heading = screens.find(node => node.dataset.screen === screen).querySelector('h1,h2');
    heading.setAttribute('tabindex','-1');
    heading.focus({preventScroll:true});
    if (next === 'promos') syncCarousel();
    return;
  }

  if (next === 'carrito') showCart();
  else if (next === 'cuenta') showAccount();
  else if (next === 'pedido' && cart.length) showCheckout();
  else if (next === 'confirmacion' && receipt) showReceipt(receipt);
  else if (next === 'privacidad' || next === 'terminos') showInformation(next === 'privacidad' ? 'privacy' : 'terms');
  else if (next.startsWith('producto/') && lookup(next.slice(9))) showProduct(lookup(next.slice(9)));
  else go(next === 'pedido' || next === 'confirmacion' ? 'carrito' : 'inicio',true);
}

function backFromDetail() {
  if (currentView === 'checkout') go('carrito');
  else if (currentView === 'confirmed') go('inicio');
  else if (currentView === 'privacy' || currentView === 'terms' || currentView === 'account') go('info');
  else go('menu');
}

function shots(product, described = false, lazy = true) {
  const ids = product.images || [product.id];
  return '<div class="shots' + (ids.length > 1 ? ' pair' : '') + '">' + ids.map(id => image(id, described ? lookup(id).name : '', lazy)).join('') + '</div>';
}

function flash(message) {
  const target = !detail.hidden && $('#inline-status') ? $('#inline-status') : $('#toast');
  clearTimeout(toastTimer);
  $('#toast').textContent = '';
  target.textContent = message;
  toastTimer = setTimeout(() => { target.textContent = ''; }, 3600);
}

function openView(view, markup) {
  const changed = view !== currentView;
  currentView = view;
  body.innerHTML = markup;
  const orderViews = ['cart','checkout','confirmed'];
  const tab = view === 'product' ? 'menu' : orderViews.includes(view) ? 'carrito' : '';
  activate('detail',tab,changed);
  $('#dialog-title').focus({preventScroll:true});
}

function title(text) {
  return '<h2 id="dialog-title" tabindex="-1">' + text + '</h2>';
}

function field(label, markup) {
  return '<label class="field">' + label + markup + '</label>';
}

function options(values, current) {
  return values.map(([id,label]) => '<option value="' + id + '"' + (id === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>').join('');
}

$('#close').onclick = backFromDetail;

$('#categories').innerHTML = [['Todos',null], ...categories].map(([label,id]) =>
  '<button type="button" data-category="' + label + '">' + (id ? image(id) : '') + label + '</button>'
).join('');

function renderMenu() {
  const query = normalize($('#search').value);
  const visible = products.filter(product =>
    (category === 'Todos' || product.category === category) &&
    (!onlyFavorites || favorites.has(product.id)) &&
    normalize(product.name + ' ' + product.category + ' ' + product.text).includes(query)
  );
  document.querySelectorAll('[data-category]').forEach(button => button.setAttribute('aria-pressed', button.dataset.category === category));
  $('#fav-toggle').setAttribute('aria-pressed', onlyFavorites);
  $('#product-title').textContent = onlyFavorites ? 'Tus favoritos guardados' : query || category !== 'Todos' ? 'Productos del menú' : 'Tus favoritos de siempre';
  $('#results').textContent = visible.length + (visible.length === 1 ? ' producto' : ' productos');
  $('#products').innerHTML = visible.map(product => {
    const favorite = favorites.has(product.id);
    return '<article class="product"><div class="product-media ' + product.style + '">' +
    shots(product,true) + (product.tag ? '<span class="tag">' + product.tag + '</span>' : '') +
    '<button class="icon heart" data-favorite="' + product.id + '" aria-label="Favorito: ' + product.name + '" aria-pressed="' + favorite + '">' + icon('heart') + '</button></div>' +
    '<div class="product-copy"><h4><button class="product-name" data-product="' + product.id + '">' + product.name + '</button></h4><p>' + product.text + '</p>' +
    '<div class="product-bottom"><strong>' + money(product.price) + '</strong>' +
    (product.unavailable ? '<small>Agotado</small>' : '<button class="icon" data-product="' + product.id + '" aria-label="Personalizar y agregar ' + product.name + '">+</button>') + '</div></div></article>';
  }).join('') || '<div class="empty"><p>' + (onlyFavorites && favorites.size === 0 ? 'Aún no guardas favoritos. Toca el corazón de un producto para guardarlo.' : 'No encontramos coincidencias. Prueba otra búsqueda o categoría.') + '</p><button class="btn outline" data-reset>Ver todo el menú</button></div>';
}

const optionSets = {
  size:[['Chico',0],['Mediano',12],['Grande',20]],
  milk:[['Sin leche',0],['Entera',0],['Deslactosada',0],['Avena',10]],
  flavor:[['Sin jarabe',0],['Vainilla',8],['Caramelo',8],['Avellana',8]],
  coffeeExtra:[['Sin extra',0],['Shot de espresso',15]],
  refresherExtra:[['Sin extra',0],['Limón extra',5]],
  sandwichExtra:[['Sin extra',0],['Queso extra',12],['Tocino extra',18]]
};

function productOption(name, label, set) {
  return field(label,'<select name="' + name + '" data-set="' + set + '">' +
    options(optionSets[set].map(([value,cost]) => [value,value + (cost ? ' (+' + money(cost) + ')' : '')])) + '</select>');
}

function showProduct(product) {
  let custom = '';
  if (product.options === 'coffee') {
    custom = productOption('size','Tamaño','size') + productOption('milk','Leche','milk') +
      productOption('flavor','Sabor','flavor') + productOption('extra','Complemento','coffeeExtra');
  }
  if (product.options === 'refresher') custom = productOption('size','Tamaño','size') + productOption('extra','Complemento','refresherExtra');
  if (product.options === 'sandwich') custom = productOption('extra','Complemento','sandwichExtra');

  openView('product', title(product.name) + '<div class="detail-media ' + product.style + '">' +
    shots(product,true,false) + '</div><p>' + product.text + ' · ' + money(product.price) + ' MXN</p>' +
    (product.unavailable ? '<p class="error">Agotado por el momento.</p><button class="btn outline" data-close>Regresar al menú</button>' :
    '<form class="stack" id="customize"><div class="split">' + custom + field('Cantidad','<input name="quantity" type="number" min="1" max="99" value="1" required inputmode="numeric">') +
    '</div>' + field('Instrucciones especiales (opcional)','<textarea name="notes" rows="2" maxlength="160" placeholder="Ej. Poco hielo"></textarea>') +
    '<button class="btn primary" type="submit">Agregar al carrito · <span id="detail-price">' + money(product.price) + '</span></button></form>'));

  if (product.unavailable) return;
  const form = $('#customize');
  function selection() {
    const selected = [...form.querySelectorAll('select')].map(select => optionSets[select.dataset.set][select.selectedIndex]);
    const unit = selected.reduce((amount, [,cost]) => amount + cost, product.price);
    return {unit, details:selected.map(([value]) => value), quantity:Number(form.elements.quantity.value), notes:form.elements.notes.value.trim()};
  }
  form.oninput = () => {
    const {unit,quantity} = selection();
    $('#detail-price').textContent = money(unit * (form.elements.quantity.validity.valid ? quantity : 1));
  };
  form.onsubmit = event => {
    event.preventDefault();
    const item = selection();
    const key = JSON.stringify([product.id,item.details,item.notes]);
    const existing = cart.find(line => line.key === key);
    if (existing && existing.quantity + item.quantity > 99) {
      form.elements.quantity.setCustomValidity('El límite por preparación es de 99 piezas.');
      form.elements.quantity.reportValidity();
      form.elements.quantity.setCustomValidity('');
      return;
    }
    if (existing) existing.quantity += item.quantity;
    else cart.push({...item,key,id:product.id});
    persistCart(true);
    go('carrito');
    flash(product.name + ' se agregó a tu carrito.');
  };
}

function persistCart(animate = false) {
  save('cart',cart);
  renderCounts(animate);
}

function renderCounts(animate = false) {
  const count = cart.reduce((sum,item) => sum + item.quantity,0);
  document.querySelectorAll('[data-count]').forEach(node => {
    node.textContent = count;
    node.parentElement.setAttribute('aria-label','Carrito, ' + count + (count === 1 ? ' producto' : ' productos'));
    if (animate) {
      node.classList.remove('pulse');
      requestAnimationFrame(() => node.classList.add('pulse'));
    }
  });
}

const methods = [['pickup','Recolección gratis'],['delivery','Entrega · $35 MXN']];
const locationOptions = locations.map(location => [location.name,location.name + ' · demo']);

function totals() {
  const subtotal = cart.reduce((amount,item) => amount + item.unit * item.quantity,0);
  const discount = coupon === 'DUNKIN10' ? Math.round(subtotal * 10) / 100 : 0;
  const delivery = method === 'delivery' ? 35 : 0;
  return {subtotal,discount,delivery,total:subtotal - discount + delivery};
}

function totalMarkup() {
  const {subtotal,discount,delivery,total} = totals();
  return '<div class="line"><span>Subtotal</span><strong>' + money(subtotal) + '</strong></div>' +
    '<div class="line"><span>Descuento</span><strong>−' + money(discount) + '</strong></div>' +
    '<div class="line"><span>Entrega</span><strong>' + money(delivery) + '</strong></div>' +
    '<div class="line"><strong>Total MXN</strong><strong>' + money(total) + '</strong></div>';
}

function showCart(focusSelector) {
  if (!cart.length) {
    openView('cart',title('Tu carrito') + '<div class="stack"><p>Tu carrito está vacío. Elige algo del menú para armar tu pedido.</p><a class="btn primary" href="#menu" data-order>Explora el menú</a></div>');
    return;
  }
  const rows = cart.map((item,index) => {
    const name = lookup(item.id).name;
    return '<article class="cart-row"><div class="line"><strong>' + name + '</strong><strong>' + money(item.unit * item.quantity) + '</strong></div>' +
      (item.details.length ? '<small>' + escapeHtml(item.details.join(' · ')) + '</small>' : '') +
      (item.notes ? '<small>Nota: ' + escapeHtml(item.notes) + '</small>' : '') +
      '<div class="line"><div class="cart-qty"><button class="icon" data-cart="minus" data-index="' + index + '" aria-label="Restar una pieza de ' + name + '"' + (item.quantity === 1 ? ' disabled' : '') + '>−</button><span aria-label="Cantidad">' + item.quantity + '</span><button class="icon" data-cart="plus" data-index="' + index + '" aria-label="Sumar una pieza de ' + name + '"' + (item.quantity === 99 ? ' disabled' : '') + '>+</button></div>' +
      '<button class="remove" data-cart="remove" data-index="' + index + '">Quitar<span class="sr"> ' + name + '</span></button></div></article>';
  }).join('');

  openView('cart',title('Tu carrito') + rows + '<div class="stack">' +
    '<form class="promo-form" id="coupon">' + field('Código (prueba DUNKIN10)','<input name="code" maxlength="24" value="' + coupon + '" autocomplete="off">') +
    '<button class="btn outline">Aplicar</button></form><p id="inline-status" role="status">' + (coupon ? 'DUNKIN10 aplicado. Borra el código y aplica para quitarlo.' : '') + '</p>' +
    field('¿Cómo lo quieres?','<select id="method">' + options(methods,method) + '</select>') +
    '<div id="totals" class="stack" aria-live="polite">' + totalMarkup() + '</div><button class="btn primary" data-checkout>Continuar con el pedido</button></div>');
  if (focusSelector) {
    const control = $(focusSelector);
    if (control && !control.disabled) control.focus();
  }
  $('#method').onchange = event => {
    method = event.target.value;
    save('method',method);
    $('#totals').innerHTML = totalMarkup();
  };
  $('#coupon').onsubmit = event => {
    event.preventDefault();
    const code = event.currentTarget.elements.code.value.trim().toUpperCase();
    const status = $('#inline-status');
    if (code && code !== 'DUNKIN10') {
      status.classList.add('error');
      status.textContent = 'Código inválido. Prueba DUNKIN10.' + (coupon ? ' El descuento anterior sigue aplicado.' : '');
      return;
    }
    coupon = code;
    save('coupon',coupon);
    status.classList.remove('error');
    status.textContent = coupon ? 'Descuento del 10 % aplicado.' : 'Descuento retirado.';
    $('#totals').innerHTML = totalMarkup();
  };
}

function showCheckout() {
  openView('checkout',title('Datos de tu pedido') + '<p>Simulación de compra sin cobro. Puedes usar datos ficticios.</p><form class="stack" id="checkout">' +
    field('Nombre','<input name="name" autocomplete="name" required pattern=".*[^\\s].*" maxlength="70" value="' + escapeHtml(profile.name || '') + '">') +
    field('Correo electrónico','<input name="email" type="email" autocomplete="email" required maxlength="120" value="' + escapeHtml(profile.email || '') + '">') +
    (method === 'delivery'
      ? field('Dirección de entrega','<input name="address" autocomplete="street-address" required pattern=".*[^\\s].*" maxlength="150">') +
        field('Código postal','<input name="postal" autocomplete="postal-code" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" title="Cinco dígitos" required>')
      : field('Sucursal de demostración','<select name="location" required>' + options([['','Selecciona una sucursal'],...locationOptions],branch) + '</select>')) +
    '<div class="stack">' + totalMarkup() + '</div><button class="btn primary" id="confirm-order">Confirmar pedido de demostración</button><button class="btn outline" type="button" data-open="cart">Volver al carrito</button></form>');

  $('#checkout').onsubmit = async event => {
    event.preventDefault();
    const button = $('#confirm-order');
    if (button.disabled) return;
    const form = event.currentTarget;
    const name = form.elements.name.value.trim();
    const place = method === 'pickup' ? form.elements.location.value : 'Entrega a domicilio';
    const order = {number:'DD-' + Date.now().toString(36).slice(-6).toUpperCase(),name,place,total:totals().total};
    button.disabled = true;
    button.textContent = 'Confirmando…';
    form.setAttribute('aria-busy','true');
    cart = [];
    coupon = '';
    lastOrder = order;
    persistCart();
    save('coupon',coupon);
    save('last-order',order);
    await new Promise(resolve => requestAnimationFrame(resolve));
    receipt = order;
    if (currentView === 'checkout') go('confirmacion',true);
    else if (currentView === 'cart') showCart();
  };
}

function showReceipt(order) {
  openView('confirmed',title('¡Pedido confirmado!') + '<div class="stack"><div class="receipt">' +
    '<p>Gracias, ' + escapeHtml(order.name) + '.</p><p><strong>Folio ' + order.number + '</strong></p><p>' +
    escapeHtml(order.place) + ' · ' + money(order.total) + ' MXN</p></div>' +
    '<p>Pedido de demostración. No se realizó ningún cargo.</p><a class="btn primary" href="#inicio">Listo</a></div>');
}

function showAccount() {
  openView('account',title('Mi cuenta') + '<p>Guarda tus datos de demostración en este navegador.</p>' +
    '<form class="stack" id="profile">' + field('Nombre','<input name="name" autocomplete="name" maxlength="70" required pattern=".*[^\\s].*" value="' + escapeHtml(profile.name || '') + '">') +
    field('Correo','<input name="email" type="email" autocomplete="email" maxlength="120" required value="' + escapeHtml(profile.email || '') + '">') +
    '<button class="btn primary">Guardar perfil local</button><p id="inline-status" role="status"></p></form>' +
    (lastOrder ? '<div class="receipt"><strong>Último pedido de demostración</strong><p>' + escapeHtml(lastOrder.number) + ' · ' + money(lastOrder.total) + ' MXN</p></div>' : ''));
  $('#profile').onsubmit = event => {
    event.preventDefault();
    const fields = event.currentTarget.elements;
    profile = {name:fields.name.value.trim(),email:fields.email.value};
    save('profile',profile);
    flash('Tu perfil se guardó en este navegador.');
  };
}

function renderLocations() {
  const query = normalize($('#location-search').value);
  const matches = locations.filter(location => normalize(location.name + ' ' + location.area).includes(query));
  $('#location-results').innerHTML = matches.map(location =>
    '<div class="location"><div><strong>' + location.name + '</strong><small>' + location.area + '</small></div><button class="btn outline" data-branch="' + location.name + '" aria-pressed="' + (branch === location.name) + '">' +
    (branch === location.name ? 'Seleccionada' : 'Elegir') + '<span class="sr"> ' + location.name + '</span></button></div>'
  ).join('') || '<p>No encontramos ubicaciones. Prueba con una ciudad o código postal.</p>';
}

$('#promo-track').innerHTML = promotions.map(promo =>
  '<article class="promo ' + promo.color + '"><div class="promo-copy"><p>' + promo.label + '</p><h3>' +
  promo.title + '</h3><button class="btn" data-product="' + promo.id + '">Ver detalle<span class="sr"> de ' +
  lookup(promo.id).name + '</span></button></div>' + shots(lookup(promo.id)) + '</article>'
).join('');

function moveCarousel(direction) {
  const track = $('#promo-track');
  const distance = track.firstElementChild.getBoundingClientRect().width + 16;
  track.scrollBy({left:direction * distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}
function syncCarousel() {
  const track = $('#promo-track');
  $('#prev').disabled = track.scrollLeft < 2;
  $('#next').disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
}
$('#prev').onclick = () => moveCarousel(-1);
$('#next').onclick = () => moveCarousel(1);
$('#promo-track').addEventListener('scroll',syncCarousel,{passive:true});
new ResizeObserver(syncCarousel).observe($('#promo-track'));

function resetMenu(favoritesOnly = false) {
  category = 'Todos';
  onlyFavorites = favoritesOnly;
  $('#search').value = '';
  renderMenu();
}

$('#search').oninput = renderMenu;
$('#location-search').oninput = renderLocations;
$('#fav-toggle').onclick = () => go(onlyFavorites ? 'menu' : 'favoritos');

function setNavigation(open) {
  $('#nav').classList.toggle('open',open);
  $('#hamburger').setAttribute('aria-expanded',open);
  $('#hamburger').setAttribute('aria-label',open ? 'Cerrar navegación' : 'Abrir navegación');
}
$('#hamburger').onclick = () => setNavigation(!$('#nav').classList.contains('open'));
$('#nav').onclick = event => { if (event.target.closest('a')) setNavigation(false); };
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#nav').classList.contains('open')) {
    setNavigation(false);
    $('#hamburger').focus();
  }
});

const information = {
  privacy:['Aviso de privacidad','Los favoritos, el carrito, tu perfil opcional y el último folio se guardan localmente en este navegador. El correo y la dirección capturados en el pedido no se transmiten ni se conservan al confirmar. Puedes borrar el almacenamiento desde la configuración de tu navegador.'],
  terms:['Términos y condiciones','El catálogo, las sucursales, las promociones y los precios de este proyecto forman parte de una demostración. Los pedidos son simulados y no generan cargos, reservaciones ni entregas.']
};

document.addEventListener('click', event => {
  const button = event.target.closest('button,a');
  if (!button) return;
  const {category:filter,product,favorite,open,cart:change,index,branch:pickup} = button.dataset;
  if (button.hasAttribute('data-close')) backFromDetail();
  if (button.hasAttribute('data-order')) resetMenu();
  if (button instanceof HTMLAnchorElement && button.getAttribute('href')?.startsWith('#') &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    go(button.hash.slice(1));
  }
  if (button.hasAttribute('data-reset')) {
    if (route() === 'favoritos') go('menu');
    else resetMenu();
  }
  if (button.hasAttribute('data-reset')) $('#search').focus({preventScroll:true});
  if (filter) {
    category = filter;
    renderMenu();
  }
  if (product) go('producto/' + product);
  if (favorite) {
    if (favorites.has(favorite)) favorites.delete(favorite);
    else favorites.add(favorite);
    save('favorites',[...favorites]);
    renderMenu();
    (document.querySelector('[data-favorite="' + favorite + '"]') || $('#fav-toggle')).focus({preventScroll:true});
    flash(favorites.has(favorite) ? 'Guardado en favoritos.' : 'Eliminado de favoritos.');
  }
  if (screenRoutes[open]) go(screenRoutes[open]);
  if (change) {
    const item = cart[Number(index)];
    if (change === 'remove') cart.splice(Number(index),1);
    if (change === 'plus') item.quantity = Math.min(99,item.quantity + 1);
    if (change === 'minus') item.quantity = Math.max(1,item.quantity - 1);
    persistCart();
    showCart('[data-cart="' + change + '"][data-index="' + index + '"]');
  }
  if (button.hasAttribute('data-checkout')) go('pedido');
  if (pickup) {
    branch = pickup;
    method = 'pickup';
    save('branch',branch);
    save('method',method);
    renderLocations();
    [...document.querySelectorAll('[data-branch]')].find(node => node.dataset.branch === pickup)?.focus({preventScroll:true});
    flash(pickup + ' seleccionada para recolección.');
  }
});

function showInformation(view) {
  openView(view,title(information[view][0]) + '<p>' + information[view][1] + '</p>');
}

window.addEventListener('hashchange',renderRoute);

const reveal = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('reveal');
    reveal.unobserve(entry.target);
  });
},{threshold:.12});
document.querySelectorAll('.menu-section,.promos,.locations').forEach(section => reveal.observe(section));

renderMenu();
renderLocations();
renderCounts();
renderRoute();
