# Ommarce Inventory Hub

Ommarce — Inventory Management Platform

Build the frontend for a modern inventory and sales management platform called Ommarce.

For this phase, focus entirely on the frontend experience, application structure, navigation, reusable components, interactions, and responsive behavior.

Do not design or integrate the database yet. Use realistic mock data and local frontend state where necessary so the application feels functional and can be connected to a backend later.

1. Design Reference

I will provide screenshots/reference images from a system we designed previously.

Use those references as the primary visual direction for Ommarce.

Study and reproduce the same general design language, including:

* Overall application shell
* Left sidebar structure
* Content positioning
* Internal page margins
* Spacing and whitespace
* Card treatment
* Border radius
* Typography hierarchy
* Navigation behavior
* Header treatment
* Tables
* Forms
* Buttons
* Dropdowns
* Modals/sheets
* Icons
* Responsive behavior
* Visual density

Do not blindly copy text or functionality from the reference. Adapt its visual system to Ommarce and its inventory-management requirements.

The result should feel like the same design family, but as a purpose-built inventory and sales platform.

2. Application Layout

Create a desktop-first dashboard application.

Left Sidebar

The application must have a persistent left-side navigation sidebar.

The sidebar must be collapsible.

Expanded state:

* Show icons and navigation labels.
* Show the Ommarce identity/logo at the top.
* Clearly indicate the currently active section.

Collapsed state:

* Reduce the sidebar to a compact icon-only navigation.
* Preserve tooltips or another clear way of identifying each navigation item.
* Keep navigation fully usable.

The collapse/expand interaction should feel smooth and polished.

Main Content

The main application content should NOT stretch edge-to-edge.

Keep the content contained within the central workspace with intentional spacing/gaps around it, following the provided design reference.

Pages should feel spacious, organized, and easy to scan rather than crowded.

The application shell should remain consistent while navigating between sections.

3. Primary Navigation

Create the following main sections:

* Dashboard
* Inventory
* Sales
* Customers
* Payments & Debts
* Distribution Points
* Reports
* Users & Access
* Settings

Use appropriate icons for each section.

4. Dashboard

Design the Dashboard as the operational overview of Ommarce.

Include useful summary cards such as:

* Total Products
* Current Stock
* Stock Value
* Today’s Sales
* Revenue Collected
* Outstanding Customer Balance
* Low Stock Items
* Stock at Distribution Points

Add useful visual sections for:

* Recent sales
* Recent payments
* Low-stock products
* Outstanding customer payments
* Stock movements
* Sales performance
* Distribution point performance

Use charts only where they genuinely improve understanding.

5. Inventory

Create a complete inventory interface.

Each product can contain:

* Product image
* Product name
* Unique product code
* Quantity in stock
* Purchase price
* Selling price
* Discount
* Current selling price
* Stock status
* Location

Support interfaces for:

* Adding a product
* Editing a product
* Viewing product details
* Searching products
* Filtering products
* Sorting
* Stock adjustments
* Recording stock received
* Viewing stock movement history
* Transferring stock

Product status should make conditions such as:

* In Stock
* Low Stock
* Out of Stock

easy to identify visually without making the interface excessively colorful.

6. Sales

Create a sales workflow that supports different real-world payment situations.

A customer may:

* Pay fully and take the items immediately.
* Take the items and pay later.
* Pay partially and complete payment later.
* Pay fully before collecting the items.

The interface must therefore treat payment status and item collection/fulfillment status separately.

A sale should display information such as:

* Sale/reference number
* Customer
* Products
* Quantity
* Price
* Discount
* Total
* Amount paid
* Remaining balance
* Payment status
* Collection/fulfillment status
* Location
* Salesperson
* Date

Payment statuses:

* Unpaid
* Partially Paid
* Paid

Fulfillment statuses:

* Not Collected
* Partially Collected
* Collected

Design a simple, fast New Sale flow where staff can select a customer, add products, adjust quantities, apply permitted discounts, see the total, record an initial payment, select payment method, and complete the transaction.

7. Payments & Debts

Supported payment methods are:

* Mobile Money
* Cash
* Bank Transfer

A sale can have multiple payments.

For example, a customer can pay part through Mobile Money and complete the remaining balance later in Cash.

Create interfaces for:

* Recording payments
* Viewing payment history
* Outstanding balances
* Partially paid sales
* Fully paid sales
* Customer debts
* Payment details

Make outstanding amounts and due payments very easy for staff to understand.

Do not mix payment status with whether the customer has physically collected the products.

8. Customers

Create customer management with:

* Customer name
* Contact information
* Current outstanding balance
* Total purchases
* Transaction history
* Payment history
* Credit/debt history

The customer detail page should provide a clear overview of the relationship between their purchases, payments, and outstanding balance.

9. Distribution Points

Ommarce operates with a Main Branch and multiple Official Distribution Points / Official Stores.

Create a location management interface showing:

* Location name
* Location type
* Stock available
* Stock value
* Recent sales
* Transfers
* Performance summary
* Staff

Allow users with appropriate access to initiate stock transfers between the Main Branch and distribution points.

Clearly show statuses such as:

* Pending
* In Transit
* Received
* Cancelled

10. Users & Access

Create the frontend for role-based access management.

Initial role examples:

* Owner / Super Admin
* Administrator
* Manager
* Branch Manager
* Stock Manager
* Cashier / Salesperson
* Viewer / Auditor

Create interfaces for:

* Viewing users
* Adding users
* Assigning roles
* Activating/deactivating users
* Viewing user details
* Managing permissions

Permissions should eventually support actions such as:

* View inventory
* Add products
* Adjust stock
* Transfer stock
* Create sales
* Apply discounts
* Record payments
* View debts
* View reports
* View profit information
* Manage users

For this frontend phase, use mock permissions and frontend state only.

11. Reports

Create a clean reporting experience for:

* Sales
* Revenue
* Profit
* Inventory
* Stock movement
* Customer debts
* Payments
* Distribution points

Include useful date filters such as:

* Today
* This Week
* This Month
* Custom Range

Reports should be visually clear and easy for management to understand.

12. Interaction & UX

The system will be used frequently during everyday business operations, so prioritize speed and clarity.

Use:

* Search
* Filters
* Sort controls
* Pagination where appropriate
* Context menus
* Confirmation dialogs for destructive actions
* Toasts/feedback states
* Empty states
* Loading/skeleton states
* Clear form validation
* Responsive tables
* Consistent status badges

Important actions such as New Sale, Add Product, Record Payment, and Transfer Stock should always be easy to find.

Avoid excessive cards, gradients, decorative elements, oversized typography, unnecessary animations, and dashboard clutter.

The UI should feel like a serious operational business product.

13. Responsive Behavior

Prioritize desktop because this is an administration platform, but make the interface responsive.

On smaller screens:

* Sidebar should transform appropriately.
* Tables should remain usable.
* Forms should adapt.
* Important actions should remain accessible.
* Avoid horizontal layout breakage.

14. Frontend Architecture

Build the interface using reusable components and maintain a clean component architecture.

Create shared components for elements such as:

* Sidebar
* Page headers
* Data tables
* Search
* Filters
* Status badges
* Buttons
* Inputs
* Selects
* Product cards
* Metric cards
* Modals
* Drawers
* Empty states
* Confirmation dialogs

Use realistic mock data throughout the platform.

Interactions should actually work at the frontend level rather than producing a collection of static screens.

Navigation, sidebar collapsing, search, filtering, forms, modals, product selection, sale calculations, payment calculations, and other primary interactions should behave realistically.

15. Important Scope

This phase is frontend only.

Do not spend time designing:

* Database schemas
* SQL
* Migrations
* Backend APIs
* Authentication backend
* Server infrastructure

Structure the frontend cleanly so these systems can be connected later.

Start by analyzing the supplied visual references, establish Ommarce’s shared application shell and design system from them, and then implement the dashboard and remaining modules consistently.

The final result should feel like a cohesive, production-quality inventory management application—not a collection of unrelated dashboard templates.



## Build with Lovable


- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
