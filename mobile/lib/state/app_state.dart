import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import '../models/models.dart';
import '../services/api_service.dart';

/// State management for the driver app
class AppState extends ChangeNotifier {
  final ApiService _api = ApiService();
  
  List<Delivery> _deliveries = [];
  Delivery? _activeDelivery;
  DriverProfile? _profile;
  Position? _currentPosition;
  bool _isLoading = false;
  bool _isAuthenticated = false;
  String? _error;
  StreamSubscription<Position>? _locationSub;

  // Getters
  List<Delivery> get deliveries => _deliveries;
  List<Delivery> get pendingDeliveries =>
      _deliveries.where((d) => d.status == 'assigned' || d.status == 'accepted').toList();
  List<Delivery> get activeDeliveries =>
      _deliveries.where((d) => d.isActive).toList();
  List<Delivery> get completedDeliveries =>
      _deliveries.where((d) => d.status == 'delivered' || d.status == 'paid').toList();
  Delivery? get activeDelivery => _activeDelivery;
  DriverProfile? get profile => _profile;
  Position? get currentPosition => _currentPosition;
  bool get isLoading => _isLoading;
  bool get isAuthenticated => _isAuthenticated;
  String? get error => _error;
  ApiService get api => _api;

  /// Initialize — check auth state and load data
  Future<void> init() async {
    await _api.init();
    _isAuthenticated = _api.isAuthenticated;
    if (_isAuthenticated) {
      await refresh();
    }
    notifyListeners();
  }

  /// Login
  Future<bool> login(String email, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    final success = await _api.login(email, password);
    if (success) {
      _isAuthenticated = true;
      await refresh();
    } else {
      _error = 'Invalid credentials';
    }

    _isLoading = false;
    notifyListeners();
    return success;
  }

  /// Logout
  Future<void> logout() async {
    await _api.logout();
    _isAuthenticated = false;
    _deliveries = [];
    _activeDelivery = null;
    _profile = null;
    _locationSub?.cancel();
    notifyListeners();
  }

  /// Refresh all data
  Future<void> refresh() async {
    _isLoading = true;
    notifyListeners();

    await Future.wait([
      _loadDeliveries(),
      _loadProfile(),
    ]);

    // Find active delivery
    _activeDelivery = _deliveries.cast<Delivery?>().firstWhere(
          (d) => d!.isActive,
          orElse: () => null,
        );

    _isLoading = false;
    notifyListeners();
  }

  Future<void> _loadDeliveries() async {
    _deliveries = await _api.getDeliveries();
  }

  Future<void> _loadProfile() async {
    _profile = await _api.getProfile();
  }

  /// Start location tracking for active delivery
  Future<void> startTracking() async {
    final permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      await Geolocator.requestPermission();
    }

    _locationSub?.cancel();
    _locationSub = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 50, // Update every 50 meters
      ),
    ).listen((position) {
      _currentPosition = position;
      _api.sendLocationUpdate(position.latitude, position.longitude);
      notifyListeners();
    });

    // Get initial position
    try {
      _currentPosition = await Geolocator.getCurrentPosition();
      notifyListeners();
    } catch (e) {
      debugPrint('Location error: $e');
    }
  }

  /// Stop location tracking
  void stopTracking() {
    _locationSub?.cancel();
    _locationSub = null;
  }

  /// Update delivery status
  Future<bool> updateStatus(String orderId, String status) async {
    if (_currentPosition == null) {
      _error = 'Location unavailable';
      notifyListeners();
      return false;
    }

    _isLoading = true;
    notifyListeners();

    final success = await _api.updateDeliveryStatus(
      orderId,
      status,
      latitude: _currentPosition!.latitude,
      longitude: _currentPosition!.longitude,
    );

    if (success) {
      await refresh();
      if (status == 'in_transit') {
        await startTracking();
      } else if (status == 'delivered') {
        stopTracking();
      }
    } else {
      _error = 'Failed to update status';
    }

    _isLoading = false;
    notifyListeners();
    return success;
  }

  @override
  void dispose() {
    _locationSub?.cancel();
    super.dispose();
  }
}
