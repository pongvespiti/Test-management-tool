-- Time-based reminders: a stand booking about to start, a device held for a long time.
ALTER TYPE "notification_kind" ADD VALUE 'booking_soon';
ALTER TYPE "notification_kind" ADD VALUE 'device_held';
