/* Componente de mapa compartilhado (painel e ficha do caso). */
window.MC = window.MC || {};

MC.criarMapa = function (container, opts) {
  opts = opts || {};
  var el = typeof container === "string" ? document.getElementById(container) : container;
  if (!el) return null;

  var map = L.map(el, { scrollWheelZoom: false, zoomControl: true })
    .setView(opts.centro || [-2.5206, -45.0821], opts.zoom || 14);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);

  if (opts.interativo === false) {
    map.dragging.disable();
    map.touchZoom.disable();
    map.doubleClickZoom.disable();
    map.scrollWheelZoom.disable();
    map.boxZoom.disable();
    map.keyboard.disable();
    if (map.zoomControl) map.zoomControl.remove();
  }

  var problemasLayer = L.layerGroup().addTo(map);
  var acoesLayer = L.layerGroup().addTo(map);
  var acoesVisiveis = opts.acoes !== false;

  function elemento(tag, classe, texto) {
    var node = document.createElement(tag);
    if (classe) node.className = classe;
    if (texto != null) node.textContent = String(texto);
    return node;
  }

  function popupProblema(p) {
    var st = MC.status(p.status);
    var popup = elemento("div", "map-popup");
    var foto = MC.capaUrl(p.capa);
    if (foto) {
      var img = elemento("img");
      img.src = foto;
      img.alt = "";
      popup.appendChild(img);
    }
    popup.appendChild(elemento("h4", "", p.titulo));
    popup.appendChild(elemento("div", "meta", [p.codigo, p.bairro, MC.fmtData(p.data_relato)].filter(Boolean).join(" · ")));
    var selos = elemento("div");
    selos.style.marginTop = "5px";
    selos.appendChild(elemento("span", "stamp " + st.st, st.l));
    if (p.tem_indicacao) {
      var cam = elemento("span", "stamp st-cam", "Na Câmara");
      cam.style.marginTop = "4px";
      selos.appendChild(document.createTextNode(" "));
      selos.appendChild(cam);
    }
    popup.appendChild(selos);
    var link = elemento("a", "", "Abrir a ficha →");
    link.href = MC.casoUrl(p.codigo);
    popup.appendChild(link);
    return popup;
  }

  function popupAcao(a, p) {
    var popup = elemento("div", "map-popup");
    popup.appendChild(elemento("h4", "", a.titulo));
    popup.appendChild(elemento("div", "meta", ["Ação da prefeitura", a.status, MC.fmtData(a.data)].filter(Boolean).join(" · ")));
    var link = elemento("a", "", "Ver no caso " + String(p.codigo == null ? "" : p.codigo) + " →");
    link.href = MC.casoUrl(p.codigo);
    popup.appendChild(link);
    return popup;
  }

  function pinProblema(p, i) {
    var st = MC.status(p.status);
    var html = '<div class="map-pin ' + (p.status === "notif" ? "notif" : "") + '" style="--pin:' + st.color + '">' +
      '<span>' + (i + 1) + '</span>' + (p.tem_indicacao ? '<i class="map-pin-cam"></i>' : "") + '</div>';
    var icon = L.divIcon({ className: "map-pin-wrap", html: html, iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -16] });
    var m = L.marker([p.lat, p.lng], { icon: icon, title: p.titulo });
    m.bindPopup(popupProblema(p));
    return m;
  }

  function pinAcao(a, p) {
    var icon = L.divIcon({
      className: "map-pin-wrap",
      html: '<div class="map-action" title="Ação da prefeitura">▦</div>',
      iconSize: [24, 24], iconAnchor: [12, 12], popupAnchor: [0, -12]
    });
    var m = L.marker([p.lat, p.lng], { icon: icon, title: a.titulo });
    m.bindPopup(popupAcao(a, p));
    return m;
  }

  function limpar() {
    problemasLayer.clearLayers();
    acoesLayer.clearLayers();
  }

  function setData(problemas, acoes) {
    limpar();
    problemas = problemas || [];
    var validos = problemas.filter(function (p) {
      return Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
        p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180;
    });
    validos.forEach(function (p, i) {
      pinProblema(p, i).addTo(problemasLayer);
    });
    (acoes || []).forEach(function (a) {
      var p = a.problema;
      if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lng) ||
          p.lat < -90 || p.lat > 90 || p.lng < -180 || p.lng > 180) return;
      pinAcao(a, p).addTo(acoesLayer);
    });
    if (validos.length) {
      var bounds = L.latLngBounds(validos.map(function (p) { return [p.lat, p.lng]; }));
      if (validos.length === 1) {
        map.setView(bounds.getCenter(), opts.zoom || 16);
      } else {
        map.fitBounds(bounds.pad(0.18), { maxZoom: 15 });
      }
    }
  }

  function toggleAcoes(on) {
    acoesVisiveis = !!on;
    if (on) map.addLayer(acoesLayer);
    else map.removeLayer(acoesLayer);
  }

  if (!acoesVisiveis) map.removeLayer(acoesLayer);

  function ponto(lat, lng, titulo) {
    limpar();
    map.setView([lat, lng], 16);
    var p = { codigo: "", titulo: titulo || "", bairro: "", data_relato: "", status: "nao", lat: lat, lng: lng };
    L.circleMarker([lat, lng], {
      radius: 11, color: "#1C1C1A", weight: 2, fillColor: "#EAE6DF", fillOpacity: 1
    }).addTo(map).bindPopup('<div class="map-popup"><h4>' + MC.esc(titulo || "Caso") + '</h4></div>');
    return p;
  }

  var api = {
    map: map,
    setData: setData,
    toggleAcoes: toggleAcoes,
    ponto: ponto
  };

  if (opts.problemas) setData(opts.problemas, opts.acoes);
  return api;
};
