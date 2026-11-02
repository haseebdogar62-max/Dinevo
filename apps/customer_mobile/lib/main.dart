import 'package:cafeos_mobile_core/mobile_core.dart';
import 'package:flutter/material.dart';

/// Build with the API address of your environment, for example:
///   flutter run --dart-define=CAFEOS_API_URL=http://10.0.2.2:4000/api/v1
/// (10.0.2.2 is the host computer as seen from the Android emulator.)
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const CafeApp(
    config: CafeAppConfig(
      appKey: 'customer',
      access: AppAccess.customer,
      gradient: CafeGradients.brand,
    ),
  ));
}
