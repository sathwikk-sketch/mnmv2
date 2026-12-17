from datetime import timedelta
from flask import Blueprint, g, jsonify
from pymongo import DESCENDING
from db import get_db, serialize_list, utc_now
from utils.auth import ROLE_DELIVERY, ROLE_KITCHEN, ROLE_MASTER, require_auth
from utils.validators import ORDER_STATUSES

dashboard_bp = Blueprint("admin_dashboard", __name__, url_prefix="/api/admin/dashboard")


@dashboard_bp.get("/stats")
@require_auth([ROLE_MASTER, ROLE_KITCHEN, ROLE_DELIVERY])
def get_stats():
    db = get_db()
    user = g.current_user_doc
    role = user.get("role")
    assigned_kitchen_id = user.get("assignedKitchenId")

    now = utc_now()
    start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0)

    order_filter = {}
    menu_filter = {}
    kitchen_filter = {"isActive": True}

    if role == ROLE_KITCHEN:
        order_filter["kitchenIds"] = assigned_kitchen_id
        menu_filter["kitchenId"] = assigned_kitchen_id
        kitchen_filter["_id"] = assigned_kitchen_id
    elif role == ROLE_DELIVERY:
        partner = db.delivery_partners.find_one({"linkedUserId": user["_id"]})
        partner_id = partner["_id"] if partner else None
        order_filter["deliveryPartnerId"] = partner_id

    orders = list(db.orders.find(order_filter).sort("createdAt", DESCENDING))

    status_counts = {status: 0 for status in ORDER_STATUSES}
    today_orders = 0
    today_sales = 0.0
    total_sales = 0.0

    for order in orders:
        st = order.get("status", "Pending")
        if st in status_counts:
            status_counts[st] += 1
        created = order.get("createdAt")
        is_today = created and created.replace(tzinfo=start_of_today.tzinfo) >= start_of_today
        if is_today:
            today_orders += 1

        # Sales exclude cancelled orders and unconfirmed raw WhatsApp enquiries?
        # Count accepted-through-delivered revenue cleanly, plus report todaySales/totalSales on non-cancelled accepted+ orders
        if st not in ("Cancelled", "Pending"):
            amount = float(order.get("total", 0) or 0)
            total_sales = round(total_sales + amount, 2)
            if is_today:
                today_sales = round(today_sales + amount, 2)

    if role == ROLE_DELIVERY:
        active_kitchens = 0
        available_items = 0
        sold_out_items = 0
    else:
        active_kitchens = db.kitchens.count_documents(
            {**kitchen_filter, "isOpen": True, "isPaused": False}
        )
        all_items = list(db.menu_items.find(menu_filter))
        available_items = sum(
            1
            for it in all_items
            if it.get("available", True)
            and (it.get("stockCount") is None or int(it.get("stockCount")) > 0)
        )
        sold_out_items = len(all_items) - available_items

    # 7-day order trend
    daily_trend = []
    for offset in range(6, -1, -1):
        day_start = start_of_today - timedelta(days=offset)
        day_end = day_start + timedelta(days=1)
        day_orders = [
            o
            for o in orders
            if o.get("createdAt")
            and day_start <= o["createdAt"].replace(tzinfo=day_start.tzinfo) < day_end
        ]
        day_revenue = sum(
            float(o.get("total", 0) or 0)
            for o in day_orders
            if o.get("status") not in ("Cancelled", "Pending")
        )
        daily_trend.append(
            {
                "date": day_start.strftime("%d %b"),
                "orders": len(day_orders),
                "sales": round(day_revenue, 2),
            }
        )

    return jsonify(
        {
            "totalOrders": len(orders),
            "ordersToday": today_orders,
            "pendingOrders": status_counts["Pending"],
            "acceptedOrders": status_counts["Accepted"],
            "preparingOrders": status_counts["Preparing"],
            "readyOrders": status_counts["Ready for Pickup"],
            "outForDeliveryOrders": status_counts["Out for Delivery"],
            "completedOrders": status_counts["Delivered"],
            "cancelledOrders": status_counts["Cancelled"],
            "todaySales": today_sales,
            "totalSales": total_sales,
            "activeKitchens": active_kitchens,
            "availableItems": available_items,
            "soldOutItems": sold_out_items,
            "statusBreakdown": status_counts,
            "dailyTrend": daily_trend,
            "recentOrders": serialize_list(orders[:8]),
        }
    )
