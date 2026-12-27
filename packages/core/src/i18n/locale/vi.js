const traitInputAttr = { placeholder: 'ví dụ: Nhập văn bản' };

export default {
  assetManager: {
    addButton: 'Thêm ảnh',
    inputPlh: 'http://path/to/the/image.jpg',
    modalTitle: 'Chọn ảnh',
    uploadTitle: 'Kéo thả tệp vào đây hoặc nhấp để tải lên',
  },
  // Here just as a reference, GrapesJS core doesn't contain any block,
  // so this should be omitted from other local files
  blockManager: {
    labels: {
      // 'block-id': 'Nhãn khối',
    },
    categories: {
      // 'category-id': 'Nhãn nhóm',
    },
  },
  canvas: {
    frameTitle: 'Khung soạn thảo',
  },
  domComponents: {
    names: {
      '': 'Box',
      wrapper: 'Body',
      text: 'Văn bản',
      comment: 'Bình luận',
      image: 'Hình ảnh',
      video: 'Video',
      label: 'Nhãn',
      link: 'Liên kết',
      map: 'Bản đồ',
      tfoot: 'Chân bảng',
      tbody: 'Thân bảng',
      thead: 'Đầu bảng',
      table: 'Bảng',
      row: 'Hàng của bảng',
      cell: 'Ô của bảng',
    },
  },
  deviceManager: {
    device: 'Thiết bị',
    devices: {
      desktop: 'Máy tính',
      tablet: 'Máy tính bảng',
      mobileLandscape: 'Di động ngang',
      mobilePortrait: 'Di động dọc',
    },
  },
  panels: {
    buttons: {
      titles: {
        preview: 'Xem trước',
        fullscreen: 'Toàn màn hình',
        'sw-visibility': 'Xem thành phần',
        'export-template': 'Xem mã',
        'open-sm': 'Mở trình quản lý kiểu',
        'open-tm': 'Cài đặt',
        'open-layers': 'Mở trình quản lý lớp',
        'open-blocks': 'Mở danh sách khối',
      },
    },
  },
  selectorManager: {
    label: 'Classes',
    selected: 'Đã chọn',
    emptyState: '- Trạng thái -',
    states: {
      hover: 'Hover',
      active: 'Click',
      'nth-of-type(2n)': 'Chẵn/Lẻ',
    },
  },
  styleManager: {
    empty: 'Chọn một phần tử trước khi dùng trình quản lý kiểu',
    layer: 'Lớp',
    fileButton: 'Hình ảnh',
    sectors: {
      general: 'Chung',
      layout: 'Bố cục',
      typography: 'Kiểu chữ',
      decorations: 'Trang trí',
      extra: 'Khác',
      flex: 'Flex',
      dimension: 'Kích thước',
    },
    // Default names for sub properties in Composite and Stack types.
    // Other labels are generated directly from their property names (eg. 'font-size' will be 'Font size').
    properties: {
      'text-shadow-h': 'X',
      'text-shadow-v': 'Y',
      'text-shadow-blur': 'Mờ',
      'text-shadow-color': 'Màu',
      'box-shadow-h': 'X',
      'box-shadow-v': 'Y',
      'box-shadow-blur': 'Mờ',
      'box-shadow-spread': 'Độ lan',
      'box-shadow-color': 'Màu',
      'box-shadow-type': 'Loại',
      'margin-top-sub': 'Trên',
      'margin-right-sub': 'Phải',
      'margin-bottom-sub': 'Dưới',
      'margin-left-sub': 'Trái',
      'padding-top-sub': 'Trên',
      'padding-right-sub': 'Phải',
      'padding-bottom-sub': 'Dưới',
      'padding-left-sub': 'Trái',
      'border-width-sub': 'Độ rộng',
      'border-style-sub': 'Kiểu',
      'border-color-sub': 'Màu',
      'border-top-left-radius-sub': 'Trên bên trái',
      'border-top-right-radius-sub': 'Trên bên phải',
      'border-bottom-right-radius-sub': 'Dưới bên phải',
      'border-bottom-left-radius-sub': 'Dưới bên trái',
      'transform-rotate-x': 'Xoay X',
      'transform-rotate-y': 'Xoay Y',
      'transform-rotate-z': 'Xoay Z',
      'transform-scale-x': 'Tỷ lệ X',
      'transform-scale-y': 'Tỷ lệ Y',
      'transform-scale-z': 'Tỷ lệ Z',
      'transition-property-sub': 'Thuộc tính',
      'transition-duration-sub': 'Thời lượng',
      'transition-timing-function-sub': 'Nhịp chuyển',
      'background-image-sub': 'Hình ảnh',
      'background-repeat-sub': 'Lặp lại',
      'background-position-sub': 'Vị trí',
      'background-attachment-sub': 'Cách cuộn',
      'background-size-sub': 'Kích thước',
    },
    // Translate options in style properties
    // options: {
    //   float: { // Id of the property
    //     ...
    //     left: 'Left', // {option id}: {Option label}
    //   }
    // }
  },
  traitManager: {
    empty: 'Chọn một phần tử trước khi dùng trình quản lý thuộc tính',
    label: 'Cài đặt thành phần',
    categories: {
      // categoryId: 'Nhãn nhóm',
    },
    traits: {
      // The core library generates the name by their `name` property
      labels: {
        // id: 'Id',
        // alt: 'Alt',
        // title: 'Title',
        // href: 'Href',
      },
      // In a simple trait, like text input, these are used on input attributes
      attributes: {
        id: traitInputAttr,
        alt: traitInputAttr,
        title: traitInputAttr,
        href: { placeholder: 'ví dụ: https://google.com' },
      },
      // In a trait like select, these are used to translate option names
      options: {
        target: {
          false: 'Cửa sổ hiện tại',
          _blank: 'Cửa sổ mới',
        },
      },
    },
  },
  storageManager: {
    recover: 'Bạn có muốn khôi phục những thay đổi chưa được lưu?',
  },
};
