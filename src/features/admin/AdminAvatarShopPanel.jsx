import React, { useCallback, useEffect, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const CATEGORY_TO_DEFAULT_SLOT = {
  hair: 'hairStyle',
  shirt: 'shirt',
  jacket: 'jacket',
  pants: 'pants',
  skirt_dress: 'skirt',
  shoes: 'shoes',
  glasses: 'glasses',
  hat: 'hat',
  backpack: 'backpack',
  accessory: 'accessory'
};

export default function AdminAvatarShopPanel({ api, onToast }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingRule, setSavingRule] = useState('');
  const [savingItem, setSavingItem] = useState('');
  const [newItem, setNewItem] = useState({
    id: '',
    name: '',
    description: '',
    category: 'hat',
    slot: 'hat',
    gender: 'all',
    price: 40,
    rarity: 'rare',
    asset_url: ''
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api('/api/avatar/admin/overview');
      setOverview(data);
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Không thể tải dữ liệu cửa hàng Avatar Shop.'));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const handleSaveRule = async (rule, nextCoins, nextActive) => {
    setSavingRule(rule.rule_key);
    try {
      await api(`/api/avatar/admin/reward-rules/${encodeURIComponent(rule.rule_key)}`, {
        method: 'PUT',
        body: JSON.stringify({ coins: Number(nextCoins), is_active: nextActive })
      });
      onToast?.(`Đã cập nhật quy tắc "${rule.label}".`);
      await load();
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Không thể cập nhật quy tắc thưởng.'));
    } finally {
      setSavingRule('');
    }
  };

  const handleToggleItem = async (item) => {
    setSavingItem(item.id);
    try {
      await api(`/api/avatar/admin/catalog/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !item.is_active })
      });
      onToast?.(`${!item.is_active ? 'Đã bật bán' : 'Đã tạm tắt'} vật phẩm "${item.name}".`);
      await load();
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Không thể cập nhật trạng thái vật phẩm.'));
    } finally {
      setSavingItem('');
    }
  };

  const handleCreateItem = async (event) => {
    event.preventDefault();
    setSavingItem('creating');
    setError('');
    try {
      await api('/api/avatar/admin/catalog', {
        method: 'POST',
        body: JSON.stringify({
          ...newItem,
          price: Number(newItem.price)
        })
      });
      setNewItem({
        id: '',
        name: '',
        description: '',
        category: 'hat',
        slot: 'hat',
        gender: 'all',
        price: 40,
        rarity: 'rare',
        asset_url: ''
      });
      onToast?.('Đã thêm vật phẩm mới vào Cửa hàng thời trang!');
      await load();
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Không thể thêm vật phẩm mới.'));
    } finally {
      setSavingItem('');
    }
  };

  return (
    <section className="dashboard-card" id="admin-avatar-shop" style={{ marginTop: 18 }}>
      <div className="card-heading">
        <div>
          <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <SystemIcon name="gift" className="avatar-ui-icon" /> Quản lý Learning Coins &amp; Cửa hàng Avatar Shop
          </h2>
          <small>Cấu hình mức thưởng xu, giới hạn ngày và quản lý trang phục bán cho học sinh</small>
        </div>
        {overview?.summary && (
          <span className="ai-usage-count" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            {overview.summary.activeCatalogItems}/{overview.summary.totalCatalogItems} vật phẩm đang bán · <SystemIcon name="star" className="avatar-ui-icon-xs" /> {overview.summary.totalCoinsCirculating} xu lưu hành
          </span>
        )}
      </div>

      {error && <p className="message error" role="alert">{error}</p>}
      {loading ? (
        <p>Đang tải cấu hình cửa hàng và điểm thưởng...</p>
      ) : overview && (
        <>
          <h3 style={{ margin: '12px 0 8px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SystemIcon name="teacher-settings" className="avatar-ui-icon-sm" /> Cấu hình quy tắc thưởng Learning Coins
          </h3>
          <div style={{ display: 'grid', gap: 8, marginBottom: 20 }}>
            {(overview.rewardRules || []).map((rule) => (
              <RuleRow key={rule.rule_key} rule={rule} busy={savingRule === rule.rule_key} onSave={handleSaveRule} />
            ))}
          </div>

          <h3 style={{ margin: '12px 0 8px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SystemIcon name="badge-new" className="avatar-ui-icon-sm" /> Thêm trang phục / phụ kiện mới
          </h3>
          <form onSubmit={handleCreateItem} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginBottom: 20 }}>
            <label>
              Mã vật phẩm (id)
              <input value={newItem.id} onChange={(e) => setNewItem({ ...newItem, id: e.target.value })} placeholder="vd: hat-astronaut" required />
            </label>
            <label>
              Tên hiển thị
              <input value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} placeholder="Mũ phi hành gia" required />
            </label>
            <label>
              Danh mục
              <select
                value={newItem.category}
                onChange={(e) => setNewItem({ ...newItem, category: e.target.value, slot: CATEGORY_TO_DEFAULT_SLOT[e.target.value] || 'accessory' })}
              >
                <option value="hair">Kiểu tóc</option>
                <option value="shirt">Áo</option>
                <option value="jacket">Áo khoác</option>
                <option value="pants">Quần</option>
                <option value="skirt_dress">Váy &amp; Đầm</option>
                <option value="shoes">Giày</option>
                <option value="glasses">Kính</option>
                <option value="hat">Mũ</option>
                <option value="backpack">Balo</option>
                <option value="accessory">Phụ kiện</option>
              </select>
            </label>
            <label>
              Giới tính
              <select value={newItem.gender} onChange={(e) => setNewItem({ ...newItem, gender: e.target.value })}>
                <option value="all">Cả nam &amp; nữ</option>
                <option value="boy">Chỉ nam</option>
                <option value="girl">Chỉ nữ</option>
              </select>
            </label>
            <label>
              Giá (Learning Coins)
              <input type="number" min="0" max="100000" value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} required />
            </label>
            <label>
              Độ hiếm
              <select value={newItem.rarity} onChange={(e) => setNewItem({ ...newItem, rarity: e.target.value })}>
                <option value="common">Phổ thông</option>
                <option value="rare">Hiếm</option>
                <option value="epic">Siêu cấp</option>
                <option value="legendary">Huyền thoại</option>
              </select>
            </label>
            <label style={{ gridColumn: '1 / -1' }}>
              Mô tả &amp; Đường dẫn PNG/WebP nền trong suốt (tùy chọn)
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8 }}>
                <input value={newItem.description} onChange={(e) => setNewItem({ ...newItem, description: e.target.value })} placeholder="Mô tả ngắn gọn cho học sinh..." />
                <input value={newItem.asset_url} onChange={(e) => setNewItem({ ...newItem, asset_url: e.target.value })} placeholder="/public/img/avatar/ten-mon-do.png (tùy chọn)" />
                <button className="primary" type="submit" disabled={savingItem === 'creating'}>
                  {savingItem === 'creating' ? 'Đang thêm...' : 'Thêm vào cửa hàng'}
                </button>
              </div>
            </label>
          </form>

          <h3 style={{ margin: '12px 0 8px', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SystemIcon name="library" className="avatar-ui-icon-sm" /> Danh sách vật phẩm ({overview.catalog?.length || 0})
          </h3>
          <div style={{ maxHeight: 320, overflowY: 'auto', display: 'grid', gap: 6 }}>
            {(overview.catalog || []).map((item) => (
              <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.8fr 0.6fr 0.7fr auto', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid #E8EEF5', borderRadius: 10, background: item.is_active ? '#FFFFFF' : '#F8F9FB', opacity: item.is_active ? 1 : 0.65 }}>
                <div>
                  <strong>{item.name}</strong>
                  <small style={{ display: 'block', color: '#7C8BA1' }}>{item.id} · {item.category} ({item.gender})</small>
                </div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <SystemIcon name="star" className="avatar-ui-icon-xs" /> {item.price} xu
                </span>
                <span style={{ fontSize: 12 }}>{item.rarity}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: item.is_active ? '#1E8A52' : '#9AA6B5' }}>
                  {item.is_active ? 'Đang bán' : 'Đã tắt'}
                </span>
                <button
                  type="button"
                  className="secondary-action"
                  disabled={savingItem === item.id}
                  onClick={() => handleToggleItem(item)}
                >
                  {item.is_active ? 'Tắt bán' : 'Bật bán'}
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function RuleRow({ rule, busy, onSave }) {
  const [coins, setCoins] = useState(rule.coins);
  const [active, setActive] = useState(rule.is_active);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 120px 120px auto', alignItems: 'center', gap: 10, padding: '8px 12px', border: '1px solid #E8EEF5', borderRadius: 10, background: '#FAFBFD' }}>
      <div>
        <strong>{rule.label}</strong>
        <small style={{ display: 'block', color: '#7C8BA1' }}>{rule.description}</small>
      </div>
      <input type="number" min="0" max="10000" value={coins} onChange={(e) => setCoins(e.target.value)} aria-label={`Số xu cho ${rule.label}`} />
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        {active ? 'Đang bật' : 'Đã tắt'}
      </label>
      <button type="button" className="secondary-action" disabled={busy} onClick={() => onSave(rule, coins, active)}>
        {busy ? 'Đang lưu...' : 'Lưu'}
      </button>
    </div>
  );
}
