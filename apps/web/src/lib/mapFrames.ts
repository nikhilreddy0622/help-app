/**
 * The two map frames (Leaflet + OpenStreetMap). A frame made with srcDoc obeys the page's Content-Security-Policy,
 * which allows inline scripts by hash, so these scripts never change: values travel in data-map on <body>.
 */
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet';
const CSS = `<link rel="stylesheet" href="${LEAFLET}.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin=""/>`;
const JS = `<script src="${LEAFLET}.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>`;
const attr = (v: unknown) => JSON.stringify(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const CLAY = '#B8432E';

export const PICKER_SCRIPT = `
var D=JSON.parse(document.body.dataset.map);
function send(m){parent.postMessage(JSON.stringify(m),'*');}
var map=L.map('m',{attributionControl:true}).setView([D.lat,D.lng],D.zoom);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
var icon=L.divIcon({className:'',html:'<div class="pin"></div>',iconSize:[24,24],iconAnchor:[12,24]});
var mk=L.marker([D.lat,D.lng],{icon:icon,draggable:true}).addTo(map);
var ring=null;
function ringUpd(ll){if(!D.radiusKm)return;if(ring)map.removeLayer(ring);
 ring=L.circle(ll,{radius:D.radiusKm*1000,color:D.color,weight:1,fillColor:D.color,fillOpacity:.08}).addTo(map);}
ringUpd([D.lat,D.lng]);
function set(ll){mk.setLatLng(ll);ringUpd(ll);send({type:'pick',lat:+ll.lat.toFixed(5),lng:+ll.lng.toFixed(5)});}
map.on('click',function(e){set(e.latlng);});
mk.on('dragend',function(){set(mk.getLatLng());});
window.addEventListener('message',function(e){if(e.source!==parent)return;try{var m=JSON.parse(e.data);
 if(m&&m.type==='set'){map.setView([m.lat,m.lng],15);mk.setLatLng([m.lat,m.lng]);ringUpd([m.lat,m.lng]);}}catch(x){}});
`;

export const AREA_SCRIPT = `
var D=JSON.parse(document.body.dataset.map);
var m=L.map('m',{zoomControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,keyboard:false}).setView([D.lat,D.lng],13);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
L.circle([D.lat,D.lng],{radius:1000,color:D.color,weight:2,fillColor:D.color,fillOpacity:.12}).addTo(m);
`;

export const pickerFrame = (v: { lat: number; lng: number }, radiusKm: number) => `<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"/>
${CSS}
<style>html,body,#m{height:100%;margin:0;background:#EAF2F1}
.pin{width:24px;height:24px;border-radius:50% 50% 50% 0;background:${CLAY};transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.4)}
.hint{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:500;background:rgba(15,23,42,.78);color:#fff;font:12px/1.2 system-ui;padding:6px 10px;border-radius:999px}</style>
</head><body data-map="${attr({ lat: v.lat || 12.9716, lng: v.lng || 77.5946, radiusKm, color: CLAY, zoom: v.lat ? 15 : 11 })}"><div id="m"></div><div class="hint">Tap or drag the pin to set your base</div>
${JS}<script>${PICKER_SCRIPT}</script></body></html>`;

export const areaFrame = (lat: number, lng: number) => `<!doctype html><html><head><meta charset="utf-8"/><meta name="referrer" content="origin"/>
${CSS}
<style>html,body,#m{height:100%;margin:0;background:#EEF3F2}.leaflet-tile-pane{filter:saturate(.6)}</style></head><body data-map="${attr({ lat, lng, color: CLAY })}"><div id="m"></div>
${JS}<script>${AREA_SCRIPT}</script></body></html>`;
