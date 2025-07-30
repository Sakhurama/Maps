let map;
let directionsRenderer;
let geocoder;
let isMapInitialized = false;
let currentMode = 'origin';
let markers = {
    origin: null,
    destination: null,
    waypoints: []
};

// Configuración de la API - AQUÍ DEBES PONER TU API KEY
const GOOGLE_MAPS_API_KEY = 'AIzaSyD3RWWXEtQZIs8MaqO8v_TUe_gFpyhCqDE'; // 🔑 Reemplaza con tu API Key

// Inicializar mapa automáticamente
window.onload = function() {
    initializeMap();
};

function initializeMap() {
    if (isMapInitialized) return;

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=geometry&callback=initMap`;
    script.onerror = function() {
        showMessage('Error al cargar Google Maps. Verifica la API Key y conexión.', 'error');
    };
    
    document.head.appendChild(script);
}

function initMap() {
    // Inicializar mapa centrado en Stichting Waterproef
    map = new google.maps.Map(document.getElementById('map'), {
        center: { lat: 52.51333223331306, lng: 5.048328917499347 }, // Stichting Waterproef
        zoom: 13,
        styles: [
            {
                featureType: 'water',
                elementType: 'geometry',
                stylers: [{ color: '#e6f3ff' }]
            },
            {
                featureType: 'landscape',
                elementType: 'geometry',
                stylers: [{ color: '#f9f9f9' }]
            },
            {
                featureType: 'road.highway',
                elementType: 'geometry',
                stylers: [{ color: '#ffffff' }]
            }
        ]
    });

    directionsRenderer = new google.maps.DirectionsRenderer({
        suppressMarkers: true, // Usaremos nuestros propios marcadores
        polylineOptions: {
            strokeColor: '#4299e1',
            strokeWeight: 4,
            strokeOpacity: 0.8
        }
    });
    directionsRenderer.setMap(map);
    
    geocoder = new google.maps.Geocoder();

    // Agregar listener para clics en el mapa
    map.addListener('click', function(event) {
        addMarkerAtPosition(event.latLng);
    });

    // Inicializar selectors de modo
    initializeModeSelectors();

    isMapInitialized = true;
    showMessage('¡Mapa cargado! Haz clic para agregar tu primer punto.', 'success');
}

function initializeModeSelectors() {
    const modeButtons = document.querySelectorAll('.mode-btn');
    modeButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            // Remover clase activa de todos los botones
            modeButtons.forEach(b => b.classList.remove('active'));
            // Agregar clase activa al botón clickeado
            this.classList.add('active');
            currentMode = this.getAttribute('data-mode');
        });
    });
}

async function addMarkerAtPosition(position) {
    const address = await getAddressFromCoordinates(position.lat(), position.lng());
    
    let markerColor, markerIcon, title;
    
    switch(currentMode) {
        case 'origin':
            // Remover marcador de origen anterior si existe
            if (markers.origin) {
                markers.origin.setMap(null);
            }
            markerColor = '#22c55e'; // Verde
            markerIcon = '🟢';
            title = 'Punto de Inicio';
            break;
            
        case 'destination':
            // Remover marcador de destino anterior si existe
            if (markers.destination) {
                markers.destination.setMap(null);
            }
            markerColor = '#ef4444'; // Rojo
            markerIcon = '🔴';
            title = 'Punto Final';
            break;
            
        case 'waypoint':
            markerColor = '#3b82f6'; // Azul
            markerIcon = '🔵';
            title = `Parada ${markers.waypoints.length + 1}`;
            break;
    }

    const marker = new google.maps.Marker({
        position: position,
        map: map,
        title: title,
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 12,
            fillColor: markerColor,
            fillOpacity: 1,
            strokeWeight: 3,
            strokeColor: '#ffffff'
        },
        animation: google.maps.Animation.DROP
    });

    // Agregar info window
    const infoWindow = new google.maps.InfoWindow({
        content: `
            <div style="padding: 5px;">
                <strong>${title}</strong><br>
                <small>${address}</small>
            </div>
        `
    });

    marker.addListener('click', function() {
        infoWindow.open(map, marker);
    });

    // Guardar el marcador según el tipo
    if (currentMode === 'origin') {
        markers.origin = marker;
    } else if (currentMode === 'destination') {
        markers.destination = marker;
    } else {
        markers.waypoints.push(marker);
    }

    // Actualizar la lista de waypoints
    updateWaypointsList();
    updateCalculateButton();
    
    // Auto-avanzar al siguiente modo lógico
    autoAdvanceMode();
}

function autoAdvanceMode() {
    const modeButtons = document.querySelectorAll('.mode-btn');
    
    if (currentMode === 'origin' && !markers.destination) {
        // Si acabamos de agregar origen y no hay destino, cambiar a waypoint
        currentMode = 'waypoint';
    } else if (currentMode === 'waypoint' && !markers.destination) {
        // Si estamos agregando waypoints y no hay destino, mantener waypoint
        // pero sugerir cambiar a destino después de algunos waypoints
        if (markers.waypoints.length >= 2) {
            currentMode = 'destination';
        }
    }
    
    // Actualizar botones activos
    modeButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-mode') === currentMode) {
            btn.classList.add('active');
        }
    });
}

async function getAddressFromCoordinates(lat, lng) {
    try {
        const response = await new Promise((resolve, reject) => {
            geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                if (status === 'OK' && results[0]) {
                    resolve(results[0].formatted_address);
                } else {
                    reject('No se pudo obtener la dirección');
                }
            });
        });
        return response;
    } catch (error) {
        return `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
    }
}

function updateWaypointsList() {
    const container = document.getElementById('waypointsList');
    container.innerHTML = '';

    let hasAnyMarker = false;

    // Agregar origen
    if (markers.origin) {
        const item = createWaypointListItem('🟢 Inicio', markers.origin, 'origin');
        container.appendChild(item);
        hasAnyMarker = true;
    }

    // Agregar waypoints
    markers.waypoints.forEach((marker, index) => {
        const item = createWaypointListItem(`🔵 Parada ${index + 1}`, marker, 'waypoint', index);
        container.appendChild(item);
        hasAnyMarker = true;
    });

    // Agregar destino
    if (markers.destination) {
        const item = createWaypointListItem('🔴 Final', markers.destination, 'destination');
        container.appendChild(item);
        hasAnyMarker = true;
    }

    if (!hasAnyMarker) {
        container.innerHTML = '<div style="text-align: center; color: #718096; padding: 20px;">Haz clic en el mapa para agregar puntos</div>';
    }
}

function createWaypointListItem(title, marker, type, index = null) {
    const div = document.createElement('div');
    div.className = 'waypoint-item';
    
    const position = marker.getPosition();
    const address = `${position.lat().toFixed(4)}, ${position.lng().toFixed(4)}`;
    
    div.innerHTML = `
        <div class="waypoint-info">
            <div class="waypoint-type">${title}</div>
            <div class="waypoint-address">${address}</div>
        </div>
        <div class="waypoint-actions">
            <button class="remove-waypoint" onclick="removeMarker('${type}', ${index})">×</button>
        </div>
    `;
    
    return div;
}

function removeMarker(type, index) {
    if (type === 'origin') {
        if (markers.origin) {
            markers.origin.setMap(null);
            markers.origin = null;
        }
    } else if (type === 'destination') {
        if (markers.destination) {
            markers.destination.setMap(null);
            markers.destination = null;
        }
    } else if (type === 'waypoint' && index !== null) {
        if (markers.waypoints[index]) {
            markers.waypoints[index].setMap(null);
            markers.waypoints.splice(index, 1);
        }
    }
    
    updateWaypointsList();
    updateCalculateButton();
    clearRoute();
}

function clearAllWaypoints() {
    // Limpiar todos los marcadores
    if (markers.origin) {
        markers.origin.setMap(null);
        markers.origin = null;
    }
    
    if (markers.destination) {
        markers.destination.setMap(null);
        markers.destination = null;
    }
    
    markers.waypoints.forEach(marker => {
        marker.setMap(null);
    });
    markers.waypoints = [];
    
    // Limpiar ruta
    clearRoute();
    
    // Actualizar interfaz
    updateWaypointsList();
    updateCalculateButton();
    
    // Resetear modo a origen
    currentMode = 'origin';
    const modeButtons = document.querySelectorAll('.mode-btn');
    modeButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-mode') === 'origin') {
            btn.classList.add('active');
        }
    });
    
    showMessage('Todos los puntos han sido eliminados.', 'success');
}

function updateCalculateButton() {
    const btn = document.getElementById('calculateBtn');
    const hasOriginAndDestination = markers.origin && markers.destination;
    
    btn.disabled = !hasOriginAndDestination;
    
    if (hasOriginAndDestination) {
        btn.textContent = '🚀 Calcular Ruta Optimizada';
    } else {
        btn.textContent = 'Agrega al menos origen y destino';
    }
}

async function calculateOptimizedRoute() {
    if (!markers.origin || !markers.destination) {
        showMessage('Necesitas al menos un punto de inicio y uno final.', 'error');
        return;
    }

    document.getElementById('loading').style.display = 'block';
    document.getElementById('map').classList.add('calculating');
    document.getElementById('routeInfo').style.display = 'none';

    try {
        const directionsService = new google.maps.DirectionsService();
        
        // Preparar waypoints
        const waypoints = markers.waypoints.map(marker => ({
            location: marker.getPosition(),
            stopover: true
        }));

        const request = {
            origin: markers.origin.getPosition(),
            destination: markers.destination.getPosition(),
            waypoints: waypoints,
            optimizeWaypoints: true,
            travelMode: google.maps.TravelMode.DRIVING,
            unitSystem: google.maps.UnitSystem.METRIC
        };

        directionsService.route(request, (result, status) => {
            document.getElementById('loading').style.display = 'none';
            document.getElementById('map').classList.remove('calculating');
            
            if (status === 'OK') {
                directionsRenderer.setDirections(result);
                displayRouteInfo(result);
                showMessage('¡Ruta optimizada calculada exitosamente!', 'success');
            } else {
                showMessage('Error al calcular la ruta: ' + status, 'error');
            }
        });

    } catch (error) {
        document.getElementById('loading').style.display = 'none';
        document.getElementById('map').classList.remove('calculating');
        showMessage('Error al procesar la ruta: ' + error.message, 'error');
    }
}

function displayRouteInfo(result) {
    const route = result.routes[0];
    let totalDistance = 0;
    let totalDuration = 0;

    route.legs.forEach(leg => {
        totalDistance += leg.distance.value;
        totalDuration += leg.duration.value;
    });

    const distanceKm = (totalDistance / 1000).toFixed(1);
    const durationHours = Math.floor(totalDuration / 3600);
    const durationMinutes = Math.floor((totalDuration % 3600) / 60);
    
    let durationText = '';
    if (durationHours > 0) {
        durationText = `${durationHours}h ${durationMinutes}m`;
    } else {
        durationText = `${durationMinutes}m`;
    }

    document.getElementById('totalDistance').textContent = `${distanceKm} km`;
    document.getElementById('totalDuration').textContent = durationText;
    document.getElementById('routeInfo').style.display = 'block';
}

function clearRoute() {
    directionsRenderer.setDirections({routes: []});
    document.getElementById('routeInfo').style.display = 'none';
}

function fitAllMarkers() {
    const bounds = new google.maps.LatLngBounds();
    let hasMarkers = false;

    if (markers.origin) {
        bounds.extend(markers.origin.getPosition());
        hasMarkers = true;
    }

    if (markers.destination) {
        bounds.extend(markers.destination.getPosition());
        hasMarkers = true;
    }

    markers.waypoints.forEach(marker => {
        bounds.extend(marker.getPosition());
        hasMarkers = true;
    });

    if (hasMarkers) {
        map.fitBounds(bounds);
        if (map.getZoom() > 15) {
            map.setZoom(15);
        }
    }
}

function showMessage(message, type) {
    const container = document.getElementById('messageContainer');
    const className = type === 'error' ? 'error-message' : 'success-message';
    
    container.innerHTML = `<div class="${className}">${message}</div>`;
    container.style.display = 'block';
    
    // Auto-ocultar después de 5 segundos
    setTimeout(() => {
        container.style.display = 'none';
    }, 5000);
}

// Función para manejar errores de Google Maps
window.gm_authFailure = function() {
    showMessage('Error de autenticación con Google Maps. Verifica la configuración de la API Key.', 'error');
};

// Simular llamada al backend (reemplazar con tu endpoint real)
async function getOptimizedRouteFromBackend(routeData) {
    try {
        const response = await fetch('/api/optimize-route', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(routeData)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.log('Simulando respuesta del backend...');
        return { success: true };
    }
}
