// Data models for the Boda-Mule driver app

class Delivery {
  final String id;
  final String orderId;
  final String hotelName;
  final String farmerName;
  final String farmerPhone;
  final String status;
  final double totalAmount;
  final DateTime deliveryDate;
  final double pickupLat;
  final double pickupLng;
  final double deliveryLat;
  final double deliveryLng;
  final List<DeliveryItem> items;
  final DateTime createdAt;

  Delivery({
    required this.id,
    required this.orderId,
    required this.hotelName,
    required this.farmerName,
    required this.farmerPhone,
    required this.status,
    required this.totalAmount,
    required this.deliveryDate,
    required this.pickupLat,
    required this.pickupLng,
    required this.deliveryLat,
    required this.deliveryLng,
    this.items = const [],
    required this.createdAt,
  });

  factory Delivery.fromJson(Map<String, dynamic> json) {
    return Delivery(
      id: json['id'] ?? '',
      orderId: json['id'] ?? '',
      hotelName: json['hotel']?['name'] ?? 'Unknown Hotel',
      farmerName: json['farmer']?['name'] ?? 'Unknown Farmer',
      farmerPhone: json['farmer']?['phoneNumber'] ?? '',
      status: json['status'] ?? 'pending',
      totalAmount: (json['totalAmount'] ?? 0).toDouble(),
      deliveryDate: DateTime.tryParse(json['deliveryDate'] ?? '') ?? DateTime.now(),
      pickupLat: (json['pickupLat'] ?? 0).toDouble(),
      pickupLng: (json['pickupLng'] ?? 0).toDouble(),
      deliveryLat: (json['deliveryLat'] ?? 0).toDouble(),
      deliveryLng: (json['deliveryLng'] ?? 0).toDouble(),
      items: (json['items'] as List?)
              ?.map((i) => DeliveryItem.fromJson(i))
              .toList() ??
          [],
      createdAt: DateTime.tryParse(json['createdAt'] ?? '') ?? DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'orderId': orderId,
        'hotelName': hotelName,
        'farmerName': farmerName,
        'status': status,
        'totalAmount': totalAmount,
        'deliveryDate': deliveryDate.toIso8601String(),
        'pickupLat': pickupLat,
        'pickupLng': pickupLng,
        'deliveryLat': deliveryLat,
        'deliveryLng': deliveryLng,
        'createdAt': createdAt.toIso8601String(),
      };

  bool get isActive =>
      status == 'picked_up' || status == 'in_transit' || status == 'accepted';
}

class DeliveryItem {
  final String name;
  final double quantity;
  final String unit;
  final double subtotal;

  DeliveryItem({
    required this.name,
    required this.quantity,
    required this.unit,
    required this.subtotal,
  });

  factory DeliveryItem.fromJson(Map<String, dynamic> json) {
    return DeliveryItem(
      name: json['produce']?['name'] ?? json['description'] ?? 'Item',
      quantity: (json['quantity'] ?? 0).toDouble(),
      unit: json['produce']?['unit'] ?? 'kg',
      subtotal: (json['subtotal'] ?? 0).toDouble(),
    );
  }
}

class DriverProfile {
  final String id;
  final String name;
  final String phone;
  final double trustScore;
  final int completedDeliveries;
  final String? vehicleRegistration;

  DriverProfile({
    required this.id,
    required this.name,
    required this.phone,
    required this.trustScore,
    required this.completedDeliveries,
    this.vehicleRegistration,
  });

  factory DriverProfile.fromJson(Map<String, dynamic> json) {
    return DriverProfile(
      id: json['id'] ?? '',
      name: json['name'] ?? '',
      phone: json['phoneNumber'] ?? '',
      trustScore: (json['trustScore'] ?? 50).toDouble(),
      completedDeliveries: json['completedDeliveries'] ?? 0,
      vehicleRegistration: json['vehicleRegistration'],
    );
  }
}

class LocationUpdate {
  final double latitude;
  final double longitude;
  final DateTime timestamp;

  LocationUpdate({
    required this.latitude,
    required this.longitude,
    required this.timestamp,
  });

  Map<String, dynamic> toJson() => {
        'latitude': latitude,
        'longitude': longitude,
        'timestamp': timestamp.toIso8601String(),
      };
}
