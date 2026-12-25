import React, { useMemo, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import ChibiAvatar from './ChibiAvatar.jsx';
import DressingRoomBackdrop from './DressingRoomBackdrop.jsx';
import {
  RARITY_META,
  SHOP_CATEGORIES,
  applyAppearanceChange,
  isItemAllowedForGender,
  isItemEquipped
} from './avatarCatalog.js';
import { CatalogItemThumb } from './ChibiParts.jsx';

export default function AvatarShopView({
  avatar,
  catalog,
  ownedIds,
  coins = 0,
  migrationReady = true,
  animation,
  speech,
  onInteract,
  onPurchaseItem,
  onEquipOwnedItem,
  onTriggerAnimation
}) {
  const gender = avatar.gender === 'girl' ? 'girl' : 'boy';
  const ownedSet = useMemo(() => new Set(ownedIds || []), [ownedIds]);
  const [selectedCat, setSelectedCat] = useState('all');
  const [previewAppearance, setPreviewAppearance] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const [confirmItem, setConfirmItem] = useState(null);
  const [buying, setBuying] = useState(false);
  const [shopNotice, setShopNotice] = useState(null);

  const visibleCategories = useMemo(
    () => SHOP_CATEGORIES.filter((cat) => gender === 'girl' || cat.id !== 'skirt_dress'),
    [gender]
  );

  const shopItems = useMemo(() => {
    return (catalog || [])
      .filter((item) => item.isActive !== false && Number(item.price) > 0 && isItemAllowedForGender(item, gender))
      .filter((item) => selectedCat === 'all' || item.category === selectedCat)
      .sort((a, b) => Number(a.price) - Number(b.price));
  }, [catalog, gender, selectedCat]);

  const displayedAppearance = previewAppearance || avatar.appearance;

  const handleTryOn = (item) => {
    const next = applyAppearanceChange(displayedAppearance, item);
    setPreviewAppearance(next);
    setPreviewItem(item);
    onTriggerAnimation('dress_up', `Đang mặc thử ${item.name}! Đẹp quá bạn ơi!`);
  };

  const handleResetPreview = () => {
    setPreviewAppearance(null);
    setPreviewItem(null);
  };

  const handleBuyRequest = (item) => {
    if (ownedSet.has(item.id)) return;
    if (!migrationReady) {
      setShopNotice({
        type: 'warn',
        text: 'Quản trị viên cần chạy migration supabase/059_avatar_companion_and_shop.sql để kích hoạt giao dịch mua bán Learning Coins.'
      });
      return;
    }
    if (coins < item.price) {
      setShopNotice({
        type: 'error',
        text: `Bạn cần ${item.price} Learning Coins để mua "${item.name}" (hiện có ${coins} xu, còn thiếu ${item.price - coins} xu). Hãy hoàn thành thêm bài học và bài tập để nhận thưởng nhé!`
      });
      onTriggerAnimation('sad', `Còn thiếu ${item.price - coins} xu nữa thôi, cùng học để kiếm thêm nhé!`);
      return;
    }
    setShopNotice(null);
    setConfirmItem(item);
  };

  const handleConfirmPurchase = async () => {
    if (!confirmItem || buying) return;
    setBuying(true);
    try {
      const result = await onPurchaseItem(confirmItem);
      setConfirmItem(null);
      setShopNotice({
        type: 'success',
        text: result?.message || `Đã mua "${confirmItem.name}" thành công! Bạn có thể mặc ngay cho ${avatar.name}.`,
        boughtItem: confirmItem
      });
      setPreviewAppearance(null);
      setPreviewItem(null);
    } catch (error) {
      setConfirmItem(null);
      setShopNotice({ type: 'error', text: error.message || 'Không thể mua vật phẩm lúc này.' });
    } finally {
      setBuying(false);
    }
  };

  return (
    <section className="shop-shell" aria-label="Cửa hàng thời trang Avatar Shop">
      {/* Cột trái: Sân khấu xem trước món hàng trực tiếp */}
      <div className="studio-stage-col shop-preview-col">
        <DressingRoomBackdrop />
        <div className="studio-stage-top">
          <div className="studio-name-pill">
            <SystemIcon name="gift" className="avatar-ui-icon" />
            <strong>Phòng thử đồ</strong>
            <span className="shop-inline-coin"><SystemIcon name="star" className="avatar-ui-icon-xs" /> {coins.toLocaleString('vi-VN')} xu</span>
          </div>
        </div>

        <div className="studio-speech" role="status" key={speech}>
          <SystemIcon name="gift" className="avatar-ui-icon" />
          <span>{speech}</span>
        </div>

        <div className="studio-character-zone" style={{ paddingLeft: 0 }}>
          <div className="studio-glow-podium" style={{ left: '50%' }} aria-hidden="true">
            <span className="podium-ring-outer" />
            <span className="podium-ring-inner" />
          </div>
          <ChibiAvatar
            appearance={displayedAppearance}
            catalog={catalog}
            animation={animation}
            size="lg"
            interactive
            onInteract={onInteract}
            label={`Xem trước trang phục trên ${avatar.name}`}
          />
        </div>

        {previewItem ? (
          <div className="shop-preview-bar">
            <span>Đang thử: <b>{previewItem.name}</b></span>
            <button type="button" onClick={handleResetPreview}>
              <SystemIcon name="undo" className="avatar-ui-icon-xs" /> Mặc lại đồ cũ
            </button>
          </div>
        ) : (
          <p className="shop-preview-tip">Bấm <b>Thử đồ</b> trên bất kỳ thẻ nào để ngắm trước khi mua!</p>
        )}
      </div>

      {/* Cột phải: Danh mục & Lưới thẻ sản phẩm cửa hàng */}
      <div className="studio-panel-col shop-catalog-col">
        <div className="studio-panel-title-row">
          <h2><SystemIcon name="gift" className="avatar-ui-icon" /> Cửa hàng thời trang</h2>
          <span><SystemIcon name="star" className="avatar-ui-icon-xs" /> {coins.toLocaleString('vi-VN')} Learning Coins</span>
        </div>

        {!migrationReady && (
          <div className="shop-notice warn" role="status">
            <span className="shop-notice-text"><SystemIcon name="info" className="avatar-ui-icon-sm" /> Chế độ xem trước cửa hàng: Quản trị viên cần chạy file <code>supabase/059_avatar_companion_and_shop.sql</code> trên Supabase để bật ví xu và giao dịch thật.</span>
          </div>
        )}

        {shopNotice && (
          <div className={`shop-notice ${shopNotice.type}`} role="status">
            <span>{shopNotice.text}</span>
            {shopNotice.boughtItem && (
              <button
                type="button"
                className="shop-notice-action"
                onClick={() => {
                  onEquipOwnedItem(shopNotice.boughtItem);
                  setShopNotice(null);
                }}
              >
                <SystemIcon name="check-blue" className="avatar-ui-icon-xs" /> Mặc ngay
              </button>
            )}
          </div>
        )}

        <div className="studio-filter-bar" role="group" aria-label="Lọc danh mục cửa hàng">
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={selectedCat === cat.id ? 'active' : ''}
              onClick={() => setSelectedCat(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="shop-item-grid">
          {shopItems.map((item) => {
            const owned = ownedSet.has(item.id);
            const equipped = isItemEquipped(avatar.appearance, item);
            const canAfford = coins >= item.price;
            const rarity = RARITY_META[item.rarity] || RARITY_META.common;
            const statusText = equipped ? 'Đang mặc' : owned ? 'Đã sở hữu' : canAfford ? 'Có thể mua' : 'Chưa đủ xu';
            const statusClass = equipped ? 'equipped' : owned ? 'owned' : canAfford ? 'buyable' : 'locked';

            return (
              <article key={item.id} className={`shop-card${equipped ? ' is-equipped' : ''}${previewItem?.id === item.id ? ' is-trying' : ''}`}>
                <div className="shop-card-top">
                  <span className="shop-rarity-pill" style={{ background: rarity.bg, color: rarity.color }}>{rarity.label}</span>
                  <span className={`shop-status-pill ${statusClass}`}>{statusText}</span>
                </div>

                <div className="shop-card-thumb">
                  <CatalogItemThumb item={item} hairColor={avatar.appearance?.hairColor} />
                </div>

                <strong className="shop-card-title">{item.name}</strong>
                <p className="shop-card-desc">{item.description}</p>

                <div className="shop-card-footer">
                  <button type="button" className="shop-btn-try" onClick={() => handleTryOn(item)}>
                    <SystemIcon name="teacher-search" className="avatar-ui-icon-xs" /> Thử
                  </button>
                  {equipped ? (
                    <button type="button" className="shop-btn-owned" disabled>
                      <SystemIcon name="completed" className="avatar-ui-icon-xs" /> Đang mặc
                    </button>
                  ) : owned ? (
                    <button type="button" className="shop-btn-equip" onClick={() => onEquipOwnedItem(item)}>
                      <SystemIcon name="check-blue" className="avatar-ui-icon-xs" /> Mặc ngay
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`shop-btn-buy${canAfford ? '' : ' insufficient'}`}
                      onClick={() => handleBuyRequest(item)}
                    >
                      <SystemIcon name="star" className="avatar-ui-icon-xs" /> {item.price}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {!shopItems.length && (
            <p className="studio-empty-grid">Danh mục này chưa có vật phẩm bán thêm.</p>
          )}
        </div>
      </div>

      {/* Hộp thoại xác nhận trước khi mua */}
      {confirmItem && (
        <div className="dressup-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="buy-confirm-title" onClick={() => !buying && setConfirmItem(null)}>
          <div className="dressup-modal" onClick={(event) => event.stopPropagation()}>
            <div className="dressup-modal-icon" aria-hidden="true">
              <SystemIcon name="gift" className="avatar-modal-icon" />
            </div>
            <h3 id="buy-confirm-title">Xác nhận mua trang phục</h3>
            <div className="shop-confirm-preview">
              <CatalogItemThumb item={confirmItem} hairColor={avatar.appearance?.hairColor} />
              <div>
                <strong>{confirmItem.name}</strong>
                <small>{confirmItem.description}</small>
              </div>
            </div>
            <p>
              Giá vật phẩm: <strong className="shop-inline-coin"><SystemIcon name="star" className="avatar-ui-icon-xs" /> {confirmItem.price} Learning Coins</strong><br />
              Số dư sau khi mua: <strong className="shop-inline-coin"><SystemIcon name="star" className="avatar-ui-icon-xs" /> {coins - confirmItem.price} Learning Coins</strong>
            </p>
            <div className="dressup-modal-actions">
              <button type="button" className="dressup-modal-btn primary" onClick={handleConfirmPurchase} disabled={buying}>
                <SystemIcon name={buying ? 'in-progress' : 'completed'} className="avatar-ui-icon-sm" />
                <span>{buying ? 'Đang xử lý...' : `Xác nhận mua (${confirmItem.price} xu)`}</span>
              </button>
              <button type="button" className="dressup-modal-btn ghost" onClick={() => setConfirmItem(null)} disabled={buying}>
                Hủy bỏ
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
