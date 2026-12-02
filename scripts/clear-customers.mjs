// حذف مشتریان (کاربران فروشگاه) و همه‌ی اطلاعات اعتباریِ آن‌ها؛ کالاها، موجودی و ادمین‌ها دست‌نخورده می‌مانند.
// پیش‌فرض فقط پیش‌نمایش (شمارش) است و چیزی حذف نمی‌شود.
//
// استفاده:
//   npm run customers:clear                      ← فقط نمایش تعداد (dry-run)
//   npm run customers:clear -- --yes             ← حذف کاربران + پروفایل/تحلیل اعتباری + اعلان‌ها + گفتگوهای پشتیبانی + OTP
//   npm run customers:clear -- --yes --with-orders  ← علاوه بر موارد بالا، سفارش‌های این کاربران هم حذف شود
//   npm run customers:clear -- --yes --synthetic-only ← فقط کاربران ساختگی (seed:demo / seed:installments)
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import CreditProfile from '../src/models/CreditProfile.js';
import CreditAssessment from '../src/models/CreditAssessment.js';
import Notification from '../src/models/Notification.js';
import SupportConversation from '../src/models/SupportConversation.js';
import PhoneOtp from '../src/models/PhoneOtp.js';
import Order from '../src/models/Order.js';

const has = (f) => process.argv.includes(f);
const yes = has('--yes'), withOrders = has('--with-orders'), synOnly = has('--synthetic-only');

await mongoose.connect(process.env.MONGODB_URI, { dbName: 'mobiler_db' });
const filter = synOnly ? { synthetic: true } : {};
const users = await User.find(filter, { _id: 1, phone: 1 }).lean();
const ids = users.map((u) => u._id), phones = users.map((u) => u.phone);
const byUser = { user: { $in: ids } };

const plan = [
  ['کاربران', User, { _id: { $in: ids } }],
  ['پروفایل اعتباری', CreditProfile, byUser],
  ['تحلیل‌های اعتباری', CreditAssessment, byUser],
  ['اعلان‌ها', Notification, byUser],
  ['گفتگوهای پشتیبانی', SupportConversation, byUser],
  ['کدهای OTP', PhoneOtp, { phone: { $in: phones } }],
  ...(withOrders ? [['سفارش‌ها', Order, byUser]] : [])
];

for (const [label, Model, q] of plan) {
  if (!yes) console.log(`${label}: ${await Model.countDocuments(q)} مورد حذف خواهد شد`);
  else console.log(`✔ ${label}: ${(await Model.deleteMany(q)).deletedCount} حذف شد`);
}
if (!withOrders) console.log(`ℹ سفارش‌ها حذف نمی‌شوند (برای حذف: --with-orders). سفارش‌های موجود: ${await Order.countDocuments(byUser)}`);
if (!yes) console.log('\nچیزی حذف نشد. برای اجرای واقعی --yes را اضافه کنید.');
await mongoose.disconnect();
