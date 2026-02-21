import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

/// API client for communicating with the SokoSync backend
class ApiService {
  static const String _baseUrl = 'http://10.0.2.2:3000/api/v1'; // Android emulator localhost
  String? _token;
  String? _driverId;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('auth_token');
    _driverId = prefs.getString('driver_id');
  }

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  String? get driverId => _driverId;
  bool get isAuthenticated => _token != null;

  /// Login with email and password
  Future<bool> login(String email, String password) async {
    try {
      final response = await http.post(
        Uri.parse('$_baseUrl/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'email': email, 'password': password}),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        _token = data['token'];
        _driverId = data['user']?['entityId'];

        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('auth_token', _token!);
        if (_driverId != null) await prefs.setString('driver_id', _driverId!);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  /// Logout
  Future<void> logout() async {
    _token = null;
    _driverId = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    await prefs.remove('driver_id');
  }

  /// Get assigned deliveries for this driver
  Future<List<Delivery>> getDeliveries({String? status}) async {
    try {
      final queryParams = <String, String>{};
      if (status != null) queryParams['status'] = status;
      if (_driverId != null) queryParams['driverId'] = _driverId!;

      final uri = Uri.parse('$_baseUrl/orders')
          .replace(queryParameters: queryParams.isEmpty ? null : queryParams);

      final response = await http.get(uri, headers: _headers);

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final items = data['items'] as List? ?? [];
        return items.map((j) => Delivery.fromJson(j)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }

  /// Get driver profile
  Future<DriverProfile?> getProfile() async {
    if (_driverId == null) return null;
    try {
      final response = await http.get(
        Uri.parse('$_baseUrl/drivers/$_driverId'),
        headers: _headers,
      );

      if (response.statusCode == 200) {
        return DriverProfile.fromJson(jsonDecode(response.body));
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Update delivery status (picked_up, in_transit, delivered)
  Future<bool> updateDeliveryStatus(
    String orderId,
    String status, {
    required double latitude,
    required double longitude,
    String? recipientSignature,
  }) async {
    try {
      final body = {
        'status': status,
        'driverId': _driverId,
        'latitude': latitude,
        'longitude': longitude,
      };
      if (recipientSignature != null) {
        body['recipientSignature'] = recipientSignature;
      }

      final response = await http.post(
        Uri.parse('$_baseUrl/orders/$orderId/delivery-status'),
        headers: _headers,
        body: jsonEncode(body),
      );

      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }

  /// Send location update for live tracking
  Future<void> sendLocationUpdate(double lat, double lng) async {
    // In production, this would be sent via WebSocket
    // For MVP, we store it and batch-send
    try {
      if (_driverId == null) return;
      // Could be extended to a dedicated tracking endpoint
    } catch (e) {
      // Silently fail — location updates are best-effort
    }
  }
}
