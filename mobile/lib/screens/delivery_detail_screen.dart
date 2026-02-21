import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/models.dart';
import '../state/app_state.dart';

class DeliveryDetailScreen extends StatelessWidget {
  final Delivery delivery;

  const DeliveryDetailScreen({super.key, required this.delivery});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();

    return Scaffold(
      appBar: AppBar(
        title: Text('Order #${delivery.id.substring(0, 8)}'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Status Progress
            _StatusProgress(status: delivery.status),
            const SizedBox(height: 24),

            // Route Card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'DELIVERY ROUTE',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1,
                        color: Color(0xFF9A9EB5),
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Pickup
                    Row(
                      children: [
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: const Color(0xFFE88D2A).withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(
                            Icons.agriculture,
                            size: 18,
                            color: Color(0xFFE88D2A),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'PICKUP',
                                style: TextStyle(
                                  fontSize: 10,
                                  color: Color(0xFF9A9EB5),
                                  letterSpacing: 1,
                                ),
                              ),
                              Text(
                                delivery.farmerName,
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                              Text(
                                delivery.farmerPhone,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: Colors.white.withValues(alpha: 0.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.call, color: Color(0xFF2D9E5E)),
                          onPressed: () {}, // Would launch phone dialer
                        ),
                      ],
                    ),

                    // Connector line
                    Padding(
                      padding: const EdgeInsets.only(left: 14),
                      child: Container(
                        width: 2,
                        height: 32,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              const Color(0xFFE88D2A).withValues(alpha: 0.5),
                              const Color(0xFF2D9E5E).withValues(alpha: 0.5),
                            ],
                          ),
                        ),
                      ),
                    ),

                    // Delivery
                    Row(
                      children: [
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: const Color(0xFF2D9E5E).withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(
                            Icons.hotel,
                            size: 18,
                            color: Color(0xFF2D9E5E),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'DELIVER TO',
                                style: TextStyle(
                                  fontSize: 10,
                                  color: Color(0xFF9A9EB5),
                                  letterSpacing: 1,
                                ),
                              ),
                              Text(
                                delivery.hotelName,
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.navigation, color: Color(0xFF0DCAF0)),
                          onPressed: () {}, // Would launch maps navigation
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),

            // Items Card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'ORDER ITEMS',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1,
                        color: Color(0xFF9A9EB5),
                      ),
                    ),
                    const SizedBox(height: 12),
                    ...delivery.items.map((item) => Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text('${item.name} × ${item.quantity.toStringAsFixed(0)} ${item.unit}'),
                              Text(
                                'KES ${item.subtotal.toStringAsFixed(0)}',
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                        )),
                    const Divider(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Total',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                        Text(
                          'KES ${delivery.totalAmount.toStringAsFixed(0)}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 18,
                            color: Color(0xFF2D9E5E),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),

            // Action Buttons
            if (delivery.status == 'assigned' || delivery.status == 'accepted')
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.local_shipping),
                  label: const Text('Pick Up Order'),
                  onPressed: state.isLoading
                      ? null
                      : () async {
                          await state.startTracking();
                          if (context.mounted) {
                            final success = await state.updateStatus(
                              delivery.id,
                              'picked_up',
                            );
                            if (success && context.mounted) {
                              Navigator.pop(context);
                            }
                          }
                        },
                ),
              ),

            if (delivery.status == 'picked_up')
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.delivery_dining),
                  label: const Text('Start Delivery'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFE88D2A),
                  ),
                  onPressed: state.isLoading
                      ? null
                      : () async {
                          final success = await state.updateStatus(
                            delivery.id,
                            'in_transit',
                          );
                          if (success && context.mounted) {
                            Navigator.pop(context);
                          }
                        },
                ),
              ),

            if (delivery.status == 'in_transit')
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  icon: const Icon(Icons.check_circle),
                  label: const Text('Confirm Delivery'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF2D9E5E),
                  ),
                  onPressed: state.isLoading
                      ? null
                      : () async {
                          final confirmed = await showDialog<bool>(
                            context: context,
                            builder: (ctx) => AlertDialog(
                              title: const Text('Confirm Delivery'),
                              content: const Text(
                                'Has the order been delivered to the hotel?',
                              ),
                              actions: [
                                TextButton(
                                  onPressed: () => Navigator.pop(ctx, false),
                                  child: const Text('Cancel'),
                                ),
                                ElevatedButton(
                                  onPressed: () => Navigator.pop(ctx, true),
                                  child: const Text('Confirm'),
                                ),
                              ],
                            ),
                          );

                          if (confirmed == true && context.mounted) {
                            final success = await state.updateStatus(
                              delivery.id,
                              'delivered',
                            );
                            if (success && context.mounted) {
                              Navigator.pop(context);
                            }
                          }
                        },
                ),
              ),

            // Location info
            if (delivery.isActive && state.currentPosition != null)
              Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Card(
                  color: const Color(0xFF1A6B3C).withValues(alpha: 0.1),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.my_location,
                          color: Color(0xFF2D9E5E),
                          size: 18,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'GPS Active — ${state.currentPosition!.latitude.toStringAsFixed(4)}, ${state.currentPosition!.longitude.toStringAsFixed(4)}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFF2D9E5E),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _StatusProgress extends StatelessWidget {
  final String status;

  const _StatusProgress({required this.status});

  @override
  Widget build(BuildContext context) {
    final steps = ['assigned', 'picked_up', 'in_transit', 'delivered'];
    final currentIndex = steps.indexOf(status);

    return Row(
      children: List.generate(steps.length * 2 - 1, (i) {
        if (i.isOdd) {
          // Connector line
          final stepIndex = i ~/ 2;
          return Expanded(
            child: Container(
              height: 3,
              color: stepIndex < currentIndex
                  ? const Color(0xFF2D9E5E)
                  : Colors.white.withValues(alpha: 0.1),
            ),
          );
        }

        final stepIndex = i ~/ 2;
        final isComplete = stepIndex <= currentIndex;
        final isCurrent = stepIndex == currentIndex;

        return Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: isComplete
                ? const Color(0xFF2D9E5E)
                : Colors.white.withValues(alpha: 0.1),
            border: isCurrent
                ? Border.all(color: const Color(0xFF2D9E5E), width: 2)
                : null,
          ),
          child: Icon(
            _stepIcon(steps[stepIndex]),
            size: 18,
            color: isComplete ? Colors.white : Colors.white38,
          ),
        );
      }),
    );
  }

  IconData _stepIcon(String step) => switch (step) {
        'assigned' => Icons.assignment,
        'picked_up' => Icons.inventory,
        'in_transit' => Icons.delivery_dining,
        'delivered' => Icons.check_circle,
        _ => Icons.circle,
      };
}
