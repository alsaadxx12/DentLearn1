import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
import Header from '../components/Header';
import { db } from '../firebase';
import { addMessage, subscribeMessages, subscribeTickets, updateTicket } from '../firestore';
import { useI18n } from '../I18nContext';

interface Ticket { id: string; userName: string; subject: string; status: string; createdAt?: any; }
interface Message { id: string; text: string; sender: string; createdAt: any; }
interface WhatsAppNumber { name: string; phone: string; }

type TicketFilter = 'all' | 'open' | 'closed';

export default function Support() {
    const { t } = useI18n();
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMsg, setNewMsg] = useState('');
    const chatEnd = useRef<HTMLDivElement>(null);
    const [showSettings, setShowSettings] = useState(false);
    const [whatsappNumbers, setWhatsappNumbers] = useState<WhatsAppNumber[]>([]);
    const [newWaName, setNewWaName] = useState('');
    const [newWaPhone, setNewWaPhone] = useState('');
    const [saving, setSaving] = useState(false);
    const [ticketFilter, setTicketFilter] = useState<TicketFilter>('all');
    const [ticketSearch, setTicketSearch] = useState('');

    useEffect(() => { const unsub = subscribeTickets(d => setTickets(d)); return () => unsub(); }, []);

    useEffect(() => {
        const loadSettings = async () => {
            const docRef = doc(db, 'settings', 'support');
            const snap = await getDoc(docRef);
            if (snap.exists()) {
                setWhatsappNumbers(snap.data().whatsappNumbers || []);
            }
        };
        loadSettings();
    }, []);

    useEffect(() => {
        if (!activeTicket) return;
        const unsub = subscribeMessages(activeTicket.id, d => {
            setMessages(d);
            setTimeout(() => chatEnd.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        });
        return () => unsub();
    }, [activeTicket?.id]);

    const stats = useMemo(() => ({
        total: tickets.length,
        open: tickets.filter(x => x.status === 'open').length,
        closed: tickets.filter(x => x.status === 'closed').length,
    }), [tickets]);

    const filteredTickets = useMemo(() => {
        let result = tickets;
        if (ticketFilter === 'open') result = result.filter(t => t.status === 'open');
        else if (ticketFilter === 'closed') result = result.filter(t => t.status === 'closed');
        if (ticketSearch.trim()) {
            const q = ticketSearch.toLowerCase();
            result = result.filter(t => t.userName.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q));
        }
        return result;
    }, [tickets, ticketFilter, ticketSearch]);

    const sendMessage = async () => {
        if (!newMsg.trim() || !activeTicket) return;
        await addMessage(activeTicket.id, { text: newMsg, sender: 'admin' });
        setNewMsg('');
    };

    const addWaNumber = () => {
        if (!newWaName.trim() || !newWaPhone.trim()) return;
        setWhatsappNumbers(prev => [...prev, { name: newWaName.trim(), phone: newWaPhone.trim() }]);
        setNewWaName('');
        setNewWaPhone('');
    };

    const removeWaNumber = (index: number) => {
        setWhatsappNumbers(prev => prev.filter((_, i) => i !== index));
    };

    const saveSettings = async () => {
        setSaving(true);
        try {
            await setDoc(doc(db, 'settings', 'support'), { whatsappNumbers });
        } catch (err) {
            console.error('Save error:', err);
        }
        setSaving(false);
    };

    const formatTime = (d: any) => {
        if (!d) return '';
        const date = d.toDate ? d.toDate() : new Date(d);
        const h = String(date.getHours()).padStart(2, '0');
        const m = String(date.getMinutes()).padStart(2, '0');
        return `${h}:${m}`;
    };

    return (
        <>
            <Header title={t('manageSupport')} subtitle={`${stats.open} ${t('openTickets')}`} />
            <div className="page-content">

                {/* ===== Stats ===== */}
                <div className="support-stats">
                    <div className="support-stat-card" style={{ borderLeft: '4px solid var(--primary)' }}>
                        <div className="support-stat-icon" style={{ background: 'var(--primary-bg)', color: 'var(--primary)' }}>📋</div>
                        <div className="support-stat-info">
                            <div className="support-stat-value">{stats.total}</div>
                            <div className="support-stat-label">{t('totalTickets')}</div>
                        </div>
                    </div>
                    <div className="support-stat-card" style={{ borderLeft: '4px solid #10B981' }}>
                        <div className="support-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10B981' }}>🟢</div>
                        <div className="support-stat-info">
                            <div className="support-stat-value" style={{ color: '#10B981' }}>{stats.open}</div>
                            <div className="support-stat-label">{t('openTicketsCount')}</div>
                        </div>
                    </div>
                    <div className="support-stat-card" style={{ borderLeft: '4px solid #EF4444' }}>
                        <div className="support-stat-icon" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444' }}>🔒</div>
                        <div className="support-stat-info">
                            <div className="support-stat-value" style={{ color: '#EF4444' }}>{stats.closed}</div>
                            <div className="support-stat-label">{t('closedTickets')}</div>
                        </div>
                    </div>
                    <div className="support-stat-card support-settings-toggle" onClick={() => setShowSettings(!showSettings)}
                        style={{ borderLeft: '4px solid #25D366', cursor: 'pointer' }}>
                        <div className="support-stat-icon" style={{ background: 'rgba(37, 211, 102, 0.1)', color: '#25D366' }}>📱</div>
                        <div className="support-stat-info">
                            <div className="support-stat-value" style={{ fontSize: 16, color: '#25D366' }}>WhatsApp</div>
                            <div className="support-stat-label">{whatsappNumbers.length} {t('registeredNumbers')}</div>
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{showSettings ? '▲' : '▼'}</span>
                    </div>
                </div>

                {/* ===== WhatsApp Settings ===== */}
                {showSettings && (
                    <div className="support-whatsapp-panel">
                        <div className="support-whatsapp-header">
                            <span>📱</span> {t('whatsappSettings')}
                        </div>
                        <div className="support-whatsapp-body">
                            {whatsappNumbers.length > 0 && (
                                <div className="support-wa-numbers">
                                    {whatsappNumbers.map((num, i) => (
                                        <div key={i} className="support-wa-chip">
                                            <div className="support-wa-chip-icon">💬</div>
                                            <div className="support-wa-chip-info">
                                                <div className="support-wa-chip-name">{num.name}</div>
                                                <div className="support-wa-chip-phone">{num.phone}</div>
                                            </div>
                                            <button className="support-wa-chip-remove" onClick={() => removeWaNumber(i)}>✕</button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div className="support-wa-form">
                                <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: 150 }}>
                                    <label className="form-label" style={{ fontSize: 12 }}>{t('phoneName')}</label>
                                    <input className="form-input" value={newWaName} onChange={e => setNewWaName(e.target.value)}
                                        placeholder={t('phoneExample')} />
                                </div>
                                <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: 150 }}>
                                    <label className="form-label" style={{ fontSize: 12 }}>{t('phoneNumber')}</label>
                                    <input className="form-input" value={newWaPhone} onChange={e => setNewWaPhone(e.target.value)}
                                        placeholder={t('phoneFormat')} style={{ direction: 'ltr' }} />
                                </div>
                                <button className="support-wa-add-btn" onClick={addWaNumber} disabled={!newWaName.trim() || !newWaPhone.trim()}>
                                    ➕ {t('add')}
                                </button>
                                <button className="support-wa-save-btn" onClick={saveSettings} disabled={saving}>
                                    {saving ? '⏳' : '💾'} {saving ? t('saving') : t('save')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ===== Chat Layout ===== */}
                <div className="support-chat-layout">
                    {/* Sidebar: Tickets */}
                    <div className="support-tickets-panel">
                        <div className="support-tickets-header">
                            <div className="support-tickets-title">📋 {t('tickets')}</div>
                            <div className="support-tickets-filters">
                                {(['all', 'open', 'closed'] as TicketFilter[]).map(f => (
                                    <button
                                        key={f}
                                        className={`support-ticket-filter ${ticketFilter === f ? 'active' : ''}`}
                                        onClick={() => setTicketFilter(f)}
                                    >
                                        {f === 'all' ? t('all') : f === 'open' ? '🟢' : '🔒'}
                                        <span>{f === 'all' ? stats.total : f === 'open' ? stats.open : stats.closed}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="support-tickets-search">
                            <input placeholder={t('searchTickets')} value={ticketSearch} onChange={e => setTicketSearch(e.target.value)} />
                            <span>🔍</span>
                        </div>
                        <div className="support-tickets-list">
                            {filteredTickets.length === 0 ? (
                                <div className="support-tickets-empty">
                                    <div>💬</div>
                                    <p>{t('noTickets')}</p>
                                </div>
                            ) : filteredTickets.map(ticket => (
                                <div
                                    key={ticket.id}
                                    className={`support-ticket-item ${activeTicket?.id === ticket.id ? 'active' : ''} ${ticket.status}`}
                                    onClick={() => setActiveTicket(ticket)}
                                >
                                    <div className="support-ticket-avatar">
                                        {(ticket.userName || '?')[0].toUpperCase()}
                                    </div>
                                    <div className="support-ticket-info">
                                        <div className="support-ticket-name">{ticket.userName}</div>
                                        <div className="support-ticket-subject">{ticket.subject}</div>
                                    </div>
                                    <span className={`support-ticket-status ${ticket.status}`}>
                                        {ticket.status === 'open' ? '🟢' : '🔒'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Chat Area */}
                    <div className="support-chat-panel">
                        {!activeTicket ? (
                            <div className="support-chat-empty">
                                <div className="support-chat-empty-icon">💬</div>
                                <h3>{t('selectTicket')}</h3>
                                <p>{t('selectTicketChat')}</p>
                            </div>
                        ) : (
                            <>
                                {/* Chat header */}
                                <div className="support-chat-header">
                                    <div className="support-chat-header-user">
                                        <div className="support-chat-header-avatar">
                                            {(activeTicket.userName || '?')[0].toUpperCase()}
                                        </div>
                                        <div>
                                            <div className="support-chat-header-name">{activeTicket.userName}</div>
                                            <div className="support-chat-header-subject">{activeTicket.subject}</div>
                                        </div>
                                    </div>
                                    <div className="support-chat-header-actions">
                                        <span className={`support-chat-header-status ${activeTicket.status}`}>
                                            {activeTicket.status === 'open' ? '🟢 ' + t('open') : '🔒 ' + t('closed')}
                                        </span>
                                        {activeTicket.status === 'open' && (
                                            <button className="support-close-btn" onClick={() => updateTicket(activeTicket.id, { status: 'closed' })}>
                                                🔒 {t('closeTicket')}
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Messages */}
                                <div className="support-chat-messages">
                                    {messages.length === 0 && (
                                        <div className="support-chat-no-messages">
                                            <span>💭</span>
                                            <p>{t('noMessages')}</p>
                                        </div>
                                    )}
                                    {messages.map(msg => (
                                        <div key={msg.id} className={`support-message ${msg.sender === 'admin' ? 'admin' : 'user'}`}>
                                            <div className="support-message-bubble">
                                                <div className="support-message-text">{msg.text}</div>
                                                <div className="support-message-time">{formatTime(msg.createdAt)}</div>
                                            </div>
                                        </div>
                                    ))}
                                    <div ref={chatEnd} />
                                </div>

                                {/* Input */}
                                {activeTicket.status === 'open' && (
                                    <div className="support-chat-input">
                                        <input
                                            value={newMsg}
                                            onChange={e => setNewMsg(e.target.value)}
                                            placeholder={t('typeMessage')}
                                            onKeyDown={e => e.key === 'Enter' && sendMessage()}
                                        />
                                        <button className="support-send-btn" onClick={sendMessage} disabled={!newMsg.trim()}>
                                            📤
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
