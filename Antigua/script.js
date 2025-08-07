// ========================================
// GOOGLE MAPS REST APIs SOLUTION
// Compatible con LabWare LIMS (JavaScript Antiguo)
// ========================================

// Configuración
var GOOGLE_API_KEY = 'AIzaSyD3RWWXEtQZIs8MaqO8v_TUe_gFpyhCqDE';
var map = null;
var markers = {
    origin: null,
    destination: null,
    waypoints: []
};
var currentMode = 'origin';

// ========================================
// 1. GEOCODING API - Convertir direcciones a coordenadas
// ========================================

function geocodeAddress(address, callback) {
    var url = 'https://maps.googleapis.com/maps/api/geocode/json?' +
              'address=' + encodeURIComponent(address) +
              '&key=' + GOOGLE_API_KEY;
    
    makeRestRequest('GET', url, null, function(response, error) {
        if (error) {
            callback(null, error);
            return;
        }
        
        if (response.status === 'OK' && response.results.length > 0) {
            var location = response.results[0].geometry.location;
            var formattedAddress = response.results[0].formatted_address;
            
            callback({
                lat: location.lat,
                lng: location.lng,
                address: formattedAddress
            }, null);
        } else {
            callback(null, new Error('No se encontró la dirección: ' + response.status));
        }
    });
}

// ========================================
// 2. REVERSE GEOCODING - Convertir coordenadas a dirección
// ========================================

function reverseGeocode(lat, lng, callback) {
    var url = 'https://maps.googleapis.com/maps/api/geocode/json?' +
              'latlng=' + lat + ',' + lng +
              '&key=' + GOOGLE_API_KEY;
    
    makeRestRequest('GET', url, null, function(response, error) {
        if (error) {
            callback('Lat: ' + lat.toFixed(4) + ', Lng: ' + lng.toFixed(4), null);
            return;
        }
        
        if (response.status === 'OK' && response.results.length > 0) {
            callback(response.results[0].formatted_address, null);
        } else {
            callback('Lat: ' + lat.toFixed(4) + ', Lng: ' + lng.toFixed(4), null);
        }
    });
}

// ========================================
// 3. DIRECTIONS API - Calcular rutas optimizadas
// ========================================

function calculateOptimizedRoute(origin, destination, waypoints, callback) {
    // Preparar waypoints para la URL
    var waypointsStr = '';
    if (waypoints && waypoints.length > 0) {
        var waypointCoords = [];
        for (var i = 0; i < waypoints.length; i++) {
            waypointCoords.push(waypoints[i].lat + ',' + waypoints[i].lng);
        }
        waypointsStr = '&waypoints=optimize:true|' + waypointCoords.join('|');
    }
    
    var url = 'https://maps.googleapis.com/maps/api/directions/json?' +
              'origin=' + origin.lat + ',' + origin.lng +
              '&destination=' + destination.lat + ',' + destination.lng +
              waypointsStr +
              '&mode=driving' +
              '&units=metric' +
              '&key=' + GOOGLE_API_KEY;
    
    makeRestRequest('GET', url, null, function(response, error) {
        if (error) {
            callback(null, error);
            return;
        }
        
        if (response.status === 'OK' && response.routes.length > 0) {
            var route = response.routes[0];
            
            // Calcular totales
            var totalDistance = 0;
            var totalDuration = 0;
            
            for (var i = 0; i < route.legs.length; i++) {
                totalDistance += route.legs[i].distance.value;
                totalDuration += route.legs[i].duration.value;
            }
            
            var optimizedRoute = {
                route: route,
                totalDistance: totalDistance, // en metros
                totalDuration: totalDuration, // en segundos
                waypointOrder: route.waypoint_order || [],
                legs: route.legs,
                overview_polyline: route.overview_polyline.points
            };
            
            callback(optimizedRoute, null);
        } else {
            callback(null, new Error('Error al calcular ruta: ' + response.status));
        }
    });
}

// ========================================
// 4. STATIC MAPS API - Generar imagen del mapa
// ========================================

function generateStaticMapUrl(origin, destination, waypoints, routePolyline) {
    var baseUrl = 'https://maps.googleapis.com/maps/api/staticmap?';
    var params = [];
    
    // Configuración del mapa
    params.push('size=800x600');
    params.push('maptype=roadmap');
    
    // Agregar marcadores
    if (origin) {
        params.push('markers=color:green|label:A|' + origin.lat + ',' + origin.lng);
    }
    
    if (destination) {
        params.push('markers=color:red|label:B|' + destination.lat + ',' + destination.lng);
    }
    
    // Agregar waypoints
    if (waypoints && waypoints.length > 0) {
        for (var i = 0; i < waypoints.length; i++) {
            var wp = waypoints[i];
            params.push('markers=color:blue|label:' + (i + 1) + '|' + wp.lat + ',' + wp.lng);
        }
    }
    
    // Agregar ruta (polyline)
    if (routePolyline) {
        params.push('path=enc:' + routePolyline);
    }
    
    params.push('key=' + GOOGLE_API_KEY);
    
    return baseUrl + params.join('&');
}

// ========================================
// 5. FUNCIONES AUXILIARES
// ========================================

// Función genérica para hacer peticiones REST
function makeRestRequest(method, url, data, callback) {
    var xhr = new XMLHttpRequest();
    
    xhr.open(method, url, true);
    
    if (data && method !== 'GET') {
        xhr.setRequestHeader('Content-Type', 'application/json');
    }
    
    xhr.onreadystatechange = function() {
        if (xhr.readyState === 4) {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    var response = JSON.parse(xhr.responseText);
                    callback(response, null);
                } catch (parseError) {
                    callback(null, parseError);
                }
            } else {
                callback(null, new Error('HTTP Error: ' + xhr.status + ' - ' + xhr.statusText));
            }
        }
    };
    
    xhr.onerror = function() {
        callback(null, new Error('Network Error'));
    };
    
    if (data && method !== 'GET') {
        xhr.send(JSON.stringify(data));
    } else {
        xhr.send();
    }
}

// Formatear distancia
function formatDistance(meters) {
    if (meters >= 1000) {
        return (meters / 1000).toFixed(1) + ' km';
    } else {
        return meters + ' m';
    }
}

// Formatear duración
function formatDuration(seconds) {
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
        return hours + 'h ' + minutes + 'm';
    } else {
        return minutes + 'm';
    }
}

// ========================================
// 6. FUNCIONES PRINCIPALES DE TU APLICACIÓN
// ========================================

// Agregar punto por coordenadas
function addPointByCoordinates(lat, lng) {
    reverseGeocode(lat, lng, function(address, error) {
        var point = {
            lat: lat,
            lng: lng,
            address: address || 'Coordenadas: ' + lat.toFixed(4) + ', ' + lng.toFixed(4)
        };
        
        addPointToRoute(point);
    });
}

// Agregar punto por dirección
function addPointByAddress(address) {
    geocodeAddress(address, function(result, error) {
        if (error) {
            showMessage('Error al geocodificar: ' + error.message, 'error');
            return;
        }
        
        addPointToRoute(result);
    });
}

// Agregar punto a la ruta según el modo actual
function addPointToRoute(point) {
    switch(currentMode) {
        case 'origin':
            markers.origin = point;
            showMessage('Punto de inicio agregado: ' + point.address, 'success');
            currentMode = 'waypoint'; // Auto-avanzar
            break;
            
        case 'destination':
            markers.destination = point;
            showMessage('Punto final agregado: ' + point.address, 'success');
            break;
            
        case 'waypoint':
            markers.waypoints.push(point);
            showMessage('Parada ' + markers.waypoints.length + ' agregada: ' + point.address, 'success');
            break;
    }
    
    updateUI();
}

// Calcular y mostrar ruta optimizada
function calculateAndShowRoute() {
    if (!markers.origin || !markers.destination) {
        showMessage('Necesitas al menos un punto de inicio y uno final.', 'error');
        return;
    }
    
    showMessage('Calculando ruta optimizada...', 'info');
    
    calculateOptimizedRoute(
        markers.origin,
        markers.destination,
        markers.waypoints,
        function(result, error) {
            if (error) {
                showMessage('Error al calcular ruta: ' + error.message, 'error');
                return;
            }
            
            // Mostrar resultados
            var distance = formatDistance(result.totalDistance);
            var duration = formatDuration(result.totalDuration);
            
            showMessage('¡Ruta calculada! Distancia: ' + distance + ', Tiempo: ' + duration, 'success');
            
            // Generar URL del mapa estático
            var mapImageUrl = generateStaticMapUrl(
                markers.origin,
                markers.destination,
                markers.waypoints,
                result.overview_polyline
            );
            
            // Mostrar mapa
            displayStaticMap(mapImageUrl);
            
            // Mostrar detalles de la ruta
            displayRouteDetails(result);
        }
    );
}

// Mostrar mapa estático
function displayStaticMap(imageUrl) {
    var mapContainer = document.getElementById('mapContainer');
    if (mapContainer) {
        mapContainer.innerHTML = '<img src="' + imageUrl + '" alt="Mapa de ruta" style="max-width: 100%; height: auto;">';
    }
}

// Mostrar detalles de la ruta
function displayRouteDetails(routeData) {
    var detailsContainer = document.getElementById('routeDetails');
    if (!detailsContainer) return;
    
    var html = '<h3>Detalles de la Ruta</h3>';
    html += '<p><strong>Distancia Total:</strong> ' + formatDistance(routeData.totalDistance) + '</p>';
    html += '<p><strong>Tiempo Total:</strong> ' + formatDuration(routeData.totalDuration) + '</p>';
    
    if (routeData.waypointOrder.length > 0) {
        html += '<p><strong>Orden optimizado de paradas:</strong> ' + routeData.waypointOrder.join(', ') + '</p>';
    }
    
    html += '<h4>Segmentos:</h4><ul>';
    for (var i = 0; i < routeData.legs.length; i++) {
        var leg = routeData.legs[i];
        html += '<li>' + leg.start_address + ' → ' + leg.end_address + 
                ' (' + formatDistance(leg.distance.value) + ', ' + formatDuration(leg.duration.value) + ')</li>';
    }
    html += '</ul>';
    
    detailsContainer.innerHTML = html;
}

// Actualizar interfaz
function updateUI() {
    // Actualizar lista de puntos
    var pointsList = document.getElementById('pointsList');
    if (pointsList) {
        var html = '';
        
        if (markers.origin) {
            html += '<div>🟢 <strong>Inicio:</strong> ' + markers.origin.address + '</div>';
        }
        
        for (var i = 0; i < markers.waypoints.length; i++) {
            html += '<div>🔵 <strong>Parada ' + (i + 1) + ':</strong> ' + markers.waypoints[i].address + '</div>';
        }
        
        if (markers.destination) {
            html += '<div>🔴 <strong>Final:</strong> ' + markers.destination.address + '</div>';
        }
        
        pointsList.innerHTML = html || '<div>No hay puntos agregados</div>';
    }
    
    // Actualizar botón de calcular
    var calculateBtn = document.getElementById('calculateBtn');
    if (calculateBtn) {
        calculateBtn.disabled = !markers.origin || !markers.destination;
    }
}

// Limpiar todos los puntos
function clearAllPoints() {
    markers.origin = null;
    markers.destination = null;
    markers.waypoints = [];
    currentMode = 'origin';
    
    updateUI();
    
    var mapContainer = document.getElementById('mapContainer');
    if (mapContainer) {
        mapContainer.innerHTML = '<p>Haz clic en "Calcular Ruta" para ver el mapa</p>';
    }
    
    showMessage('Todos los puntos han sido eliminados.', 'success');
}

// Mostrar mensajes
function showMessage(message, type) {
    var messageContainer = document.getElementById('messageContainer');
    if (!messageContainer) return;
    
    var className = type === 'error' ? 'error-message' : 
                   type === 'info' ? 'info-message' : 'success-message';
    
    messageContainer.innerHTML = '<div class="' + className + '">' + message + '</div>';
    messageContainer.style.display = 'block';
    
    // Auto-ocultar después de 5 segundos (excepto errores)
    if (type !== 'error') {
        setTimeout(function() {
            messageContainer.style.display = 'none';
        }, 5000);
    }
}

// ========================================
// 7. EJEMPLO DE USO
// ========================================

// Ejemplo de cómo usar las funciones:

/*
// 1. Agregar puntos por dirección:
addPointByAddress('Madrid, España');

// 2. Agregar puntos por coordenadas:
addPointByCoordinates(40.4168, -3.7038);

// 3. Cambiar modo manualmente:
currentMode = 'destination';

// 4. Calcular ruta:
calculateAndShowRoute();

// 5. Limpiar todo:
clearAllPoints();
*/