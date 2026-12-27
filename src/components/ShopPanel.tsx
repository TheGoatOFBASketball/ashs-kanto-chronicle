import { useState } from 'react';
import { ITEMS, ITEM_ORDER } from '../game/data';
import { artUrl, itemKey } from '../game/gameArt';
import type { Bag, ItemId } from '../game/types';
import type { AudioEngine } from '../game/audio';

interface Props {
  title: string;
  coins: number;
  bag: Bag;
  audio: AudioEngine;
  onBuy: (id: ItemId) => string;
  onClose: () => void;
}

export function ShopPanel({ title, coins, bag, audio, onBuy, onClose }: Props) {
  const [notice, setNotice] = useState('Welcome, Trainer! What will you take with you?');

  const buy = (id: ItemId) => {
    audio.ui();
    const msg = onBuy(id);
    setNotice(msg);
    if (!msg.toLowerCase().includes('not enough')) audio.item();
  };

  return (
    <div className="pause-layer shop-layer" role="dialog" aria-label="Supply shop">
      <div className="pause-panel shop-panel">
        <div className="pause-head">
          <div className="pause-title">
            <span className="shop-sign" aria-hidden="true">◆</span>
            <div>
              <b>{title.toUpperCase()}</b>
              <em>Poké Balls, Potions and travel supplies</em>
            </div>
          </div>
          <button type="button" className="mini-btn" onClick={() => { audio.cancel(); onClose(); }}>Leave (X)</button>
        </div>

        <div className="shop-purse">
          <span className="coin-dot rom" aria-hidden="true"><img src={artUrl('items/coin')} alt="" /></span>
          <span>YOUR COINS</span>
          <b>{coins.toLocaleString('en-US')}</b>
        </div>

        <div className="shop-notice" role="status">{notice}</div>

        <div className="shop-grid">
          {ITEM_ORDER.map((id) => {
            const item = ITEMS[id];
            const canAfford = coins >= item.price;
            return (
              <div key={id} className="shop-item">
                <div className="item-icon rom" aria-hidden="true"><img src={artUrl(`items/${itemKey(id)}`)} alt="" /></div>
                <div className="shop-item-main">
                  <div className="shop-item-top">
                    <b>{item.name}</b>
                    <span>In bag: {bag[id]}</span>
                  </div>
                  <p>{item.description}</p>
                </div>
                <button
                  type="button"
                  className={`pixel-btn shop-buy ${canAfford ? '' : 'is-poor'}`}
                  disabled={!canAfford}
                  onClick={() => buy(id)}
                >
                  <small>{item.price}</small> coins
                </button>
              </div>
            );
          })}
        </div>

        <div className="shop-foot">
          <span>Trainer battles and wild Pokémon wins earn coins.</span>
          <span><kbd>Esc</kbd> leaves the shop</span>
        </div>
      </div>
    </div>
  );
}
