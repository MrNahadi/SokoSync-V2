import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../state/app_state.dart';
import '../models/models.dart';
import 'delivery_detail_screen.dart';
import 'profile_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    return Scaffold(
      appBar: AppBar(
        title: ShaderMask(
          shaderCallback: (bounds) => const LinearGradient(
            colors: [Color(0xFF2D9E5E), Color(0xFFE88D2A)],
          ).createShader(bounds),
          child: const Text(
            'Boda-Mule',
            style: TextStyle(fontWeight: FontWeight.w800, color: Colors.white),
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.person_outline),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ProfileScreen()),
            ),
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: const Color(0xFF2D9E5E),
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white54,
          tabs: [
            Tab(
              text: 'Pending',
              icon: Badge(
                label: Text('${state.pendingDeliveries.length}'),
                isLabelVisible: state.pendingDeliveries.isNotEmpty,
                child: const Icon(Icons.inbox_outlined),
              ),
            ),
            Tab(
              text: 'Active',
              icon: Badge(
                label: Text('${state.activeDeliveries.length}'),
                isLabelVisible: state.activeDeliveries.isNotEmpty,
                backgroundColor: const Color(0xFFE88D2A),
                child: const Icon(Icons.delivery_dining),
              ),
            ),
            const Tab(
              text: 'History',
              icon: Icon(Icons.history),
            ),
          ],
        ),
      ),
      body: RefreshIndicator(
        onRefresh: () => state.refresh(),
        child: TabBarView(
          controller: _tabController,
          children: [
            _DeliveryList(
              deliveries: state.pendingDeliveries,
              emptyMessage: 'No pending deliveries',
              emptyIcon: Icons.inbox_outlined,
            ),
            _DeliveryList(
              deliveries: state.activeDeliveries,
              emptyMessage: 'No active deliveries',
              emptyIcon: Icons.delivery_dining,
            ),
            _DeliveryList(
              deliveries: state.completedDeliveries,
              emptyMessage: 'No completed deliveries',
              emptyIcon: Icons.history,
            ),
          ],
        ),
      ),
    );
  }
}

class _DeliveryList extends StatelessWidget {
  final List<Delivery> deliveries;
  final String emptyMessage;
  final IconData emptyIcon;

  const _DeliveryList({
    required this.deliveries,
    required this.emptyMessage,
    required this.emptyIcon,
  });

  @override
  Widget build(BuildContext context) {
    if (deliveries.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              emptyIcon,
              size: 64,
              color: Colors.white.withValues(alpha: 0.2),
            ),
            const SizedBox(height: 16),
            Text(
              emptyMessage,
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.4),
                fontSize: 16,
              ),
            ),
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: deliveries.length,
      itemBuilder: (context, index) {
        final d = deliveries[index];
        return _DeliveryCard(delivery: d);
      },
    );
  }
}

class _DeliveryCard extends StatelessWidget {
  final Delivery delivery;

  const _DeliveryCard({required this.delivery});

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => DeliveryDetailScreen(delivery: delivery),
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Header row
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '#${delivery.id.substring(0, 8)}',
                    style: TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 12,
                      color: Colors.white.withValues(alpha: 0.5),
                    ),
                  ),
                  _StatusBadge(status: delivery.status),
                ],
              ),
              const SizedBox(height: 12),

              // Hotel & Farmer
              Row(
                children: [
                  const Icon(Icons.hotel, size: 16, color: Color(0xFF2D9E5E)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      delivery.hotelName,
                      style: const TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Row(
                children: [
                  const Icon(Icons.agriculture, size: 16, color: Color(0xFFE88D2A)),
                  const SizedBox(width: 8),
                  Text(
                    delivery.farmerName,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.7),
                      fontSize: 14,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // Amount & Date
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'KES ${delivery.totalAmount.toStringAsFixed(0)}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 16,
                    ),
                  ),
                  Row(
                    children: [
                      Icon(
                        Icons.schedule,
                        size: 14,
                        color: Colors.white.withValues(alpha: 0.4),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '${delivery.deliveryDate.day}/${delivery.deliveryDate.month}',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.5),
                          fontSize: 13,
                        ),
                      ),
                    ],
                  ),
                ],
              ),

              // Items summary
              if (delivery.items.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    delivery.items.map((i) => '${i.name} ×${i.quantity.toStringAsFixed(0)}').join(', '),
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.4),
                      fontSize: 12,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final String status;

  const _StatusBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    final (Color bg, Color fg) = switch (status) {
      'pending' || 'assigned' => (
        const Color(0xFFE88D2A).withValues(alpha: 0.15),
        const Color(0xFFE88D2A)
      ),
      'accepted' || 'picked_up' || 'in_transit' => (
        const Color(0xFF0DCAF0).withValues(alpha: 0.15),
        const Color(0xFF0DCAF0)
      ),
      'delivered' || 'paid' => (
        const Color(0xFF2D9E5E).withValues(alpha: 0.15),
        const Color(0xFF2D9E5E)
      ),
      'cancelled' => (
        const Color(0xFFDC3545).withValues(alpha: 0.15),
        const Color(0xFFDC3545)
      ),
      _ => (
        Colors.white.withValues(alpha: 0.1),
        Colors.white70
      ),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        status.replaceAll('_', ' ').toUpperCase(),
        style: TextStyle(
          color: fg,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.5,
        ),
      ),
    );
  }
}
