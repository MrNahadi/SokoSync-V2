import 'dart:convert';
import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import '../models/models.dart';
import 'api_service.dart';

/// Boda-Mesh: Offline-first P2P sync layer
/// Caches deliveries locally and queues status updates for sync when online
class MeshSyncService {
  Database? _db;
  final ApiService _api;
  bool _isSyncing = false;

  MeshSyncService(this._api);

  /// Initialize the local SQLite database
  Future<void> init() async {
    final dbPath = join(await getDatabasesPath(), 'boda_mesh.db');

    _db = await openDatabase(
      dbPath,
      version: 1,
      onCreate: (db, version) async {
        // Cache for deliveries
        await db.execute('''
          CREATE TABLE cached_deliveries (
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL,
            updated_at INTEGER NOT NULL
          )
        ''');

        // Queue for pending status updates (offline actions)
        await db.execute('''
          CREATE TABLE sync_queue (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id TEXT NOT NULL,
            action TEXT NOT NULL,
            payload TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            synced INTEGER DEFAULT 0
          )
        ''');

        // Location trail for offline GPS data
        await db.execute('''
          CREATE TABLE location_trail (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            timestamp INTEGER NOT NULL,
            synced INTEGER DEFAULT 0
          )
        ''');
      },
    );

    // Start listening for connectivity changes
    Connectivity().onConnectivityChanged.listen((results) {
      if (results.any((r) => r != ConnectivityResult.none)) {
        syncPendingActions();
      }
    });
  }

  /// Cache deliveries locally for offline access
  Future<void> cacheDeliveries(List<Delivery> deliveries) async {
    if (_db == null) return;

    final batch = _db!.batch();
    for (final d in deliveries) {
      batch.insert(
        'cached_deliveries',
        {
          'id': d.id,
          'data': jsonEncode(d.toJson()),
          'updated_at': DateTime.now().millisecondsSinceEpoch,
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  /// Get cached deliveries when offline
  Future<List<Delivery>> getCachedDeliveries() async {
    if (_db == null) return [];

    final rows = await _db!.query(
      'cached_deliveries',
      orderBy: 'updated_at DESC',
    );

    return rows.map((row) {
      final data = jsonDecode(row['data'] as String) as Map<String, dynamic>;
      return Delivery.fromJson(data);
    }).toList();
  }

  /// Queue a status update for later sync (used when offline)
  Future<void> queueStatusUpdate(
    String orderId,
    String status,
    double lat,
    double lng,
  ) async {
    if (_db == null) return;

    await _db!.insert('sync_queue', {
      'order_id': orderId,
      'action': 'update_status',
      'payload': jsonEncode({
        'status': status,
        'latitude': lat,
        'longitude': lng,
      }),
      'created_at': DateTime.now().millisecondsSinceEpoch,
    });
  }

  /// Record a location point to the trail (for offline GPS)
  Future<void> recordLocation(double lat, double lng) async {
    if (_db == null) return;

    await _db!.insert('location_trail', {
      'latitude': lat,
      'longitude': lng,
      'timestamp': DateTime.now().millisecondsSinceEpoch,
    });
  }

  /// Sync all pending actions when connectivity is restored
  Future<int> syncPendingActions() async {
    if (_db == null || _isSyncing) return 0;

    _isSyncing = true;
    int synced = 0;

    try {
      // 1. Sync queued status updates
      final pendingUpdates = await _db!.query(
        'sync_queue',
        where: 'synced = 0',
        orderBy: 'created_at ASC',
      );

      for (final row in pendingUpdates) {
        final payload =
            jsonDecode(row['payload'] as String) as Map<String, dynamic>;

        final success = await _api.updateDeliveryStatus(
          row['order_id'] as String,
          payload['status'] as String,
          latitude: payload['latitude'] as double,
          longitude: payload['longitude'] as double,
        );

        if (success) {
          await _db!.update(
            'sync_queue',
            {'synced': 1},
            where: 'id = ?',
            whereArgs: [row['id']],
          );
          synced++;
        }
      }

      // 2. Sync location trail
      final pendingLocations = await _db!.query(
        'location_trail',
        where: 'synced = 0',
        orderBy: 'timestamp ASC',
        limit: 100, // Batch size
      );

      for (final loc in pendingLocations) {
        await _api.sendLocationUpdate(
          loc['latitude'] as double,
          loc['longitude'] as double,
        );
        await _db!.update(
          'location_trail',
          {'synced': 1},
          where: 'id = ?',
          whereArgs: [loc['id']],
        );
      }

      // 3. Clean up old synced records (keep last 7 days)
      final cutoff = DateTime.now()
          .subtract(const Duration(days: 7))
          .millisecondsSinceEpoch;
      await _db!.delete(
        'sync_queue',
        where: 'synced = 1 AND created_at < ?',
        whereArgs: [cutoff],
      );
      await _db!.delete(
        'location_trail',
        where: 'synced = 1 AND timestamp < ?',
        whereArgs: [cutoff],
      );
    } catch (e) {
      // Sync failures are non-fatal — will retry on next connectivity change
    } finally {
      _isSyncing = false;
    }

    return synced;
  }

  /// Check how many actions are pending sync
  Future<int> pendingCount() async {
    if (_db == null) return 0;
    final result = await _db!.rawQuery(
      'SELECT COUNT(*) as cnt FROM sync_queue WHERE synced = 0',
    );
    return Sqflite.firstIntValue(result) ?? 0;
  }

  /// Close the database
  Future<void> close() async {
    await _db?.close();
  }
}
