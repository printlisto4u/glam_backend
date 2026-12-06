const User = require('./User');
const Attendance = require('./Attendance');
const AttendanceRegularization = require('./AttendanceRegularization');
const LeaveType = require('./LeaveType');
const LeaveBalance = require('./LeaveBalance');
const LeaveRequest = require('./LeaveRequest');
const { Category, Product } = require('./Product');
const { Customer, Supplier } = require('./Party');
const { Quotation, PurchaseOrder, Bill, Payment } = require('./Documents');
const Counter = require('./Counter');
const Enquiry = require('./Enquiry');
const { Banner, SiteContent, Testimonial, Project } = require('./Cms');
const Setting = require('./Setting');
const AuditLog = require('./AuditLog');
const Notification = require('./Notification');

module.exports = {
  User,
  Attendance,
  AttendanceRegularization,
  LeaveType,
  LeaveBalance,
  LeaveRequest,
  Category,
  Product,
  Customer,
  Supplier,
  Quotation,
  PurchaseOrder,
  Bill,
  Payment,
  Counter,
  Enquiry,
  Banner,
  SiteContent,
  Testimonial,
  Project,
  Setting,
  AuditLog,
  Notification,
};
