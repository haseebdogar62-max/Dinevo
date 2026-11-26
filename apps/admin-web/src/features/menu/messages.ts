import type { Messages } from '@dinevo/ui';

type Key =
  | 'title'
  | 'subtitle'
  | 'tabs'
  | 'products'
  | 'categories'
  | 'addProduct'
  | 'addCategory'
  | 'editProduct'
  | 'editCategory'
  | 'searchPlaceholder'
  | 'allCategories'
  | 'filterCategory'
  | 'colName'
  | 'colCategory'
  | 'colPrice'
  | 'colSizes'
  | 'colAvailable'
  | 'colActions'
  | 'colProducts'
  | 'colStatus'
  | 'colOrder'
  | 'featured'
  | 'hidden'
  | 'visible'
  | 'available'
  | 'soldOut'
  | 'edit'
  | 'delete'
  | 'save'
  | 'cancel'
  | 'close'
  | 'showing'
  | 'previous'
  | 'next'
  | 'noProducts'
  | 'noProductsText'
  | 'noResults'
  | 'noCategories'
  | 'noCategoriesText'
  | 'needCategoryFirst'
  | 'name'
  | 'nameUr'
  | 'description'
  | 'sortOrder'
  | 'sortOrderHint'
  | 'activeLabel'
  | 'activeHint'
  | 'category'
  | 'chooseCategory'
  | 'price'
  | 'priceFromSize'
  | 'prepMinutes'
  | 'sku'
  | 'barcode'
  | 'optional'
  | 'availableLabel'
  | 'featuredLabel'
  | 'sizes'
  | 'sizesHint'
  | 'addSize'
  | 'sizeName'
  | 'defaultSize'
  | 'removeSize'
  | 'addons'
  | 'addonsHint'
  | 'addAddon'
  | 'addonName'
  | 'maxQty'
  | 'removeAddon'
  | 'saved'
  | 'deleted'
  | 'deleteProductTitle'
  | 'deleteProductText'
  | 'deleteCategoryTitle'
  | 'deleteCategoryText'
  | 'readOnly'
  | 'loadFailed'
  | 'retry'
  | 'shortcutHint'
  | 'minutes';

export const menuMessages: Messages<Key> = {
  en: {
    title: 'Menu',
    subtitle:
      'Categories, products, sizes and add-ons. Changes are live for customers immediately.',
    tabs: 'Menu sections',
    products: 'Products',
    categories: 'Categories',
    addProduct: 'Add product',
    addCategory: 'Add category',
    editProduct: 'Edit product',
    editCategory: 'Edit category',
    searchPlaceholder: 'Search products by name…',
    allCategories: 'All categories',
    filterCategory: 'Filter by category',
    colName: 'Name',
    colCategory: 'Category',
    colPrice: 'Price',
    colSizes: 'Sizes',
    colAvailable: 'Available',
    colActions: 'Actions',
    colProducts: 'Products',
    colStatus: 'Status',
    colOrder: 'Order',
    featured: 'Featured',
    hidden: 'Hidden',
    visible: 'Visible',
    available: 'Available',
    soldOut: 'Sold out',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    showing: 'Showing {from}–{to} of {total}',
    previous: 'Previous',
    next: 'Next',
    noProducts: 'No products yet',
    noProductsText:
      'Add your first dish or drink. You can add sizes (e.g. Half / Full) and add-ons (e.g. Extra cheese).',
    noResults: 'No products match your search.',
    noCategories: 'No categories yet',
    noCategoriesText: 'Categories group your menu, e.g. Breakfast, Burgers, Drinks.',
    needCategoryFirst: 'Create a category first, then add products to it.',
    name: 'Name (English)',
    nameUr: 'Name (Urdu)',
    description: 'Description',
    sortOrder: 'Display order',
    sortOrderHint: 'Lower numbers are shown first.',
    activeLabel: 'Visible to customers',
    activeHint: 'Hidden categories (and their products) are not shown in customer apps.',
    category: 'Category',
    chooseCategory: 'Choose a category',
    price: 'Price',
    priceFromSize: 'Taken from the default size.',
    prepMinutes: 'Preparation time (minutes)',
    sku: 'SKU',
    barcode: 'Barcode',
    optional: '(optional)',
    availableLabel: 'Available now',
    featuredLabel: 'Featured',
    sizes: 'Sizes',
    sizesHint: 'Optional. Each size has its own price, e.g. Half / Full.',
    addSize: 'Add size',
    sizeName: 'Size name',
    defaultSize: 'Default',
    removeSize: 'Remove size',
    addons: 'Add-ons',
    addonsHint: 'Optional extras customers can add, e.g. Extra cheese.',
    addAddon: 'Add add-on',
    addonName: 'Add-on name',
    maxQty: 'Max qty',
    removeAddon: 'Remove add-on',
    saved: 'Saved',
    deleted: 'Deleted',
    deleteProductTitle: 'Delete "{name}"?',
    deleteProductText:
      'It will disappear from the menu and customer apps. Past orders keep their own copy.',
    deleteCategoryTitle: 'Delete category "{name}"?',
    deleteCategoryText: 'Only empty categories can be deleted.',
    readOnly: 'You can view the menu. Only owners and managers can change it.',
    loadFailed: 'Could not load the menu.',
    retry: 'Try again',
    shortcutHint: 'Ctrl+S saves',
    minutes: 'min',
  },
  ur: {
    title: 'مینو',
    subtitle: 'کیٹیگریز، پروڈکٹس، سائز اور ایڈ آن۔ تبدیلیاں فوراً گاہکوں کو نظر آتی ہیں۔',
    tabs: 'مینو کے حصے',
    products: 'پروڈکٹس',
    categories: 'کیٹیگریز',
    addProduct: 'پروڈکٹ شامل کریں',
    addCategory: 'کیٹیگری شامل کریں',
    editProduct: 'پروڈکٹ میں ترمیم',
    editCategory: 'کیٹیگری میں ترمیم',
    searchPlaceholder: 'نام سے پروڈکٹ تلاش کریں…',
    allCategories: 'تمام کیٹیگریز',
    filterCategory: 'کیٹیگری کے حساب سے',
    colName: 'نام',
    colCategory: 'کیٹیگری',
    colPrice: 'قیمت',
    colSizes: 'سائز',
    colAvailable: 'دستیاب',
    colActions: 'ایکشن',
    colProducts: 'پروڈکٹس',
    colStatus: 'حالت',
    colOrder: 'ترتیب',
    featured: 'نمایاں',
    hidden: 'چھپی ہوئی',
    visible: 'نظر آنے والی',
    available: 'دستیاب',
    soldOut: 'ختم',
    edit: 'ترمیم',
    delete: 'حذف کریں',
    save: 'محفوظ کریں',
    cancel: 'منسوخ',
    close: 'بند کریں',
    showing: '{total} میں سے {from}–{to}',
    previous: 'پچھلا',
    next: 'اگلا',
    noProducts: 'ابھی کوئی پروڈکٹ نہیں',
    noProductsText:
      'اپنی پہلی ڈش یا مشروب شامل کریں۔ سائز (مثلاً ہاف / فل) اور ایڈ آن (مثلاً اضافی چیز) بھی شامل کر سکتے ہیں۔',
    noResults: 'تلاش سے کوئی پروڈکٹ نہیں ملی۔',
    noCategories: 'ابھی کوئی کیٹیگری نہیں',
    noCategoriesText: 'کیٹیگریز مینو کو ترتیب دیتی ہیں، مثلاً ناشتہ، برگر، مشروبات۔',
    needCategoryFirst: 'پہلے کیٹیگری بنائیں، پھر اس میں پروڈکٹس شامل کریں۔',
    name: 'نام (انگریزی)',
    nameUr: 'نام (اردو)',
    description: 'تفصیل',
    sortOrder: 'دکھانے کی ترتیب',
    sortOrderHint: 'چھوٹا نمبر پہلے دکھایا جاتا ہے۔',
    activeLabel: 'گاہکوں کو نظر آئے',
    activeHint: 'چھپی ہوئی کیٹیگری (اور اس کی پروڈکٹس) کسٹمر ایپس میں نظر نہیں آتیں۔',
    category: 'کیٹیگری',
    chooseCategory: 'کیٹیگری منتخب کریں',
    price: 'قیمت',
    priceFromSize: 'ڈیفالٹ سائز کی قیمت لی جاتی ہے۔',
    prepMinutes: 'تیاری کا وقت (منٹ)',
    sku: 'SKU',
    barcode: 'بارکوڈ',
    optional: '(اختیاری)',
    availableLabel: 'ابھی دستیاب',
    featuredLabel: 'نمایاں',
    sizes: 'سائز',
    sizesHint: 'اختیاری۔ ہر سائز کی اپنی قیمت، مثلاً ہاف / فل۔',
    addSize: 'سائز شامل کریں',
    sizeName: 'سائز کا نام',
    defaultSize: 'ڈیفالٹ',
    removeSize: 'سائز ہٹائیں',
    addons: 'ایڈ آن',
    addonsHint: 'اختیاری اضافی چیزیں، مثلاً اضافی چیز۔',
    addAddon: 'ایڈ آن شامل کریں',
    addonName: 'ایڈ آن کا نام',
    maxQty: 'زیادہ سے زیادہ',
    removeAddon: 'ایڈ آن ہٹائیں',
    saved: 'محفوظ ہو گیا',
    deleted: 'حذف ہو گیا',
    deleteProductTitle: '"{name}" حذف کریں؟',
    deleteProductText:
      'یہ مینو اور کسٹمر ایپس سے ہٹ جائے گی۔ پرانے آرڈرز میں اس کی معلومات محفوظ رہیں گی۔',
    deleteCategoryTitle: 'کیٹیگری "{name}" حذف کریں؟',
    deleteCategoryText: 'صرف خالی کیٹیگری حذف ہو سکتی ہے۔',
    readOnly: 'آپ مینو دیکھ سکتے ہیں۔ تبدیلی صرف مالک اور مینیجر کر سکتے ہیں۔',
    loadFailed: 'مینو لوڈ نہیں ہو سکا۔',
    retry: 'دوبارہ کوشش کریں',
    shortcutHint: 'Ctrl+S سے محفوظ',
    minutes: 'منٹ',
  },
};
