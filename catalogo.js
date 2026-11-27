const categories = [
  ['Calientes','caliente'], ['Fríos','helado'], ['Donas','fresa'], ['Especiales','especial'],
  ['Sándwiches','sandwich'], ['Galletas y snacks','galletas'], ['Combos','combo']
];

const products = [
  {id:'helado', name:'Café helado', category:'Fríos', price:69, text:'Café Dunkin’ servido sobre hielo. Dale tu toque con leche o jarabe.', style:'peach', tag:'FAVORITO', options:'coffee'},
  {id:'fresa', name:'Dona de fresa', category:'Donas', price:39, text:'Esponjosa, con cobertura de fresa y chispas de colores.', style:'pink', tag:'CLÁSICA'},
  {id:'sandwich', name:'Croissant de tocino', category:'Sándwiches', price:95, text:'Croissant con tocino, huevo y queso.', style:'yellow', options:'sandwich'},
  {id:'especial', name:'Refresher de frutos rojos', category:'Especiales', price:79, text:'Bebida fría con notas frutales, hielo y un toque cítrico.', style:'lilac', options:'refresher'},
  {id:'caliente', name:'Café Original Blend', category:'Calientes', price:49, text:'Café caliente de tueste medio, suave y equilibrado.', style:'pink', options:'coffee'},
  {id:'glaseada', name:'Dona glaseada', category:'Donas', price:35, text:'Dona ligera con una fina capa de glaseado.', style:'yellow'},
  {id:'galletas', name:'Galletas con chispas', category:'Galletas y snacks', price:48, text:'Dos galletas con chispas de chocolate.', style:'peach', unavailable:true},
  {id:'combo', name:'Combo desayuno', category:'Combos', price:139, text:'Café helado chico y croissant de tocino, huevo y queso.', style:'lilac'},
  {id:'duo', name:'Café y dona', category:'Combos', price:89, text:'Café helado chico y una dona de fresa.', style:'pink', images:['helado','fresa']}
];

const promotions = [
  {id:'duo', label:'CAFÉ + DONA', title:'Mejor en pareja.', color:'hotpink'},
  {id:'combo', label:'COMBO DESAYUNO', title:'Arranca con todo.', color:'orange'},
  {id:'especial', label:'BEBIDA DE TEMPORADA', title:'Frío y frutal.', color:'lilac'},
  {id:'glaseada', label:'PRODUCTO DESTACADO', title:'Un clásico dulce.', color:'yellow'}
];

const locations = [
  {name:'Coyoacán', area:'Ciudad de México · 04000'},
  {name:'Roma Norte', area:'Ciudad de México · 06700'},
  {name:'Centro de Guadalajara', area:'Guadalajara, Jalisco · 44100'},
  {name:'Centro de Monterrey', area:'Monterrey, Nuevo León · 64000'}
];
