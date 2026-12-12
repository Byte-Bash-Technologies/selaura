import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Sparkles, Target, ArrowLeft, Search, ChevronRight, PlayCircle, FileText, CheckCircle } from 'lucide-react';
import { authStore } from '../store';
import { iosAlert } from '../utils/iosAlerts';
import api from '../api';

export default function InstitutionDocs() {
  const navigate = useNavigate();
  const { user } = authStore();
  const [search, setSearch] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<any>(null);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState<string | null>(null);
  const [feedbackComments, setFeedbackComments] = useState('');

  React.useEffect(() => {
    if (selectedArticle) {
      setFeedbackComments('');
      api.get(`/general/docs-feedback?articleTitle=${encodeURIComponent(selectedArticle.title)}`)
        .then(res => {
          if (res.data.exists) {
            setFeedbackSubmitted(selectedArticle.title);
          } else {
            setFeedbackSubmitted(null);
          }
        })
        .catch(e => console.error('Failed to fetch feedback status:', e));
    }
  }, [selectedArticle]);

  const submitFeedback = async (isHelpful: boolean) => {
    try {
      await api.post('/general/docs-feedback', {
        articleTitle: selectedArticle.title,
        isHelpful,
        comments: feedbackComments
      });
      setFeedbackSubmitted(selectedArticle.title);
    } catch (e) {
      console.error('Failed to submit feedback', e);
      iosAlert('Failed to submit feedback');
    }
  };

  const institutionName = user?.full_name || 'our institution';
  const waMessage = encodeURIComponent(`Hello! I need priority support for ${institutionName} on the Selaura platform.`);
  const waLink = `https://wa.me/918248566027?text=${waMessage}`;

  const guides = [
    {
      category: 'Platform Walkthroughs',
      icon: <PlayCircle size={24} color="#3B82F6" />,
      bg: 'rgba(38, 166, 154, 0.15)',
      articles: [
        {
          title: 'Setting up your first Department',
          content: 'To set up your first department, navigate to the dashboard and click "View Departments". From there, you can click the "+" icon to establish a new departmental hierarchy. Be sure to assign a dedicated Head of Department (HOD) so they can begin structuring the classes and subjects.'
        },
        {
          title: 'Inviting Head of Departments (HODs)',
          content: 'Head of Departments are crucial for delegating workload. You can generate a unique invite link from your dashboard. Once an HOD joins, they will automatically be granted administrative rights over their assigned department.'
        },
        {
          title: 'Structuring Years and Classes',
          content: 'A strong hierarchy is the backbone of Selaura. Ensure that every Department contains the appropriate Years (e.g., 1st Year, 2nd Year). Inside each Year, create the necessary Classes (e.g., Section A, Section B). This structure allows AI insights to aggregate correctly.'
        },
        {
          title: 'Managing the Unified Staff Directory',
          content: "The Staff Directory gives you a bird's-eye view of every educator in your institution. You can filter by role (Admin vs Teacher) and quickly assess department assignments."
        }
      ]
    },
    {
      category: 'Understanding AI Insights',
      icon: <Sparkles size={24} color="#8B5CF6" />,
      bg: 'rgba(38, 166, 154, 0.15)',
      articles: [
        {
          title: 'How Selaura AI analyzes student performance',
          content: 'Selaura utilizes advanced machine learning models to constantly evaluate student grades, assignment completion rates, and participation metrics. It flags students who are trending downwards before they fail.'
        },
        {
          title: 'Interpreting Department-level risk factors',
          content: 'When a department shows a high risk factor, it usually indicates systemic issues such as poor attendance across multiple classes or a sudden drop in assessment scores. Use these insights to intervene early.'
        },
        {
          title: 'Automated attendance anomalies',
          content: 'The system automatically detects unusual patterns in attendance, such as a student missing specifically morning classes or skipping assessments. These anomalies are highlighted in your daily digest.'
        }
      ]
    },
    {
      category: 'Best Practices',
      icon: <Target size={24} color="#10B981" />,
      bg: 'rgba(38, 166, 154, 0.15)',
      articles: [
        {
          title: 'Optimizing institutional hierarchy for scale',
          content: 'When scaling to thousands of students, keep your department names standardized and ensure that no single HOD is managing more than 50 teachers to maintain operational efficiency.'
        },
        {
          title: 'Driving teacher adoption of digital assignments',
          content: 'Encourage teachers to use the digital assignment module by highlighting the automated grading features. Less time grading means more time teaching.'
        },
        {
          title: 'Using AI metrics for parent-teacher meetings',
          content: "AI metrics provide objective data. During parent-teacher meetings, use the generated trajectory graphs to clearly demonstrate a student's progress over the semester."
        }
      ]
    }
  ];

  if (selectedArticle) {
    return (
      <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '60px' }}>

        {/* Back Navigation */}
        <button
          onClick={() => setSelectedArticle(null)}
          style={{
            background: 'none', border: 'none',
            color: 'var(--text-secondary)', fontWeight: 600,
            cursor: 'pointer', display: 'flex', alignItems: 'center',
            gap: '6px', fontSize: '14px', padding: 0, alignSelf: 'flex-start'
          }}
        >
          <ArrowLeft size={16} /> Back to Guides
        </button>

        {/* Premium Hero Header — fully responsive padding & font */}
        <div style={{
          position: 'relative',
          padding: 'clamp(24px, 5vw, 48px) clamp(20px, 5vw, 56px)',
          borderRadius: '20px',
          background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(139, 92, 246, 0.08))',
          border: '1px solid var(--border-color)',
          overflow: 'hidden',
        }}>
          {/* Decorative blob — hidden on mobile to avoid overflow */}
          <div style={{
            position: 'absolute', top: 0, right: 0,
            width: 'clamp(150px, 30vw, 400px)',
            height: 'clamp(150px, 30vw, 400px)',
            background: 'radial-gradient(circle, rgba(139, 92, 246, 0.15) 0%, transparent 70%)',
            transform: 'translate(30%, -30%)',
            pointerEvents: 'none',
          }} />

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '5px 12px', borderRadius: '20px',
                background: 'var(--brand-primary)', color: '#fff',
                fontSize: '0.8rem', fontWeight: 700,
                boxShadow: '0 4px 12px rgba(38, 166, 154, 0.25)',
              }}>
                <CheckCircle size={13} /> Official Guide
              </span>
            </div>

            <h1 style={{
              fontSize: 'clamp(1.5rem, 4.5vw, 2.8rem)',
              color: 'var(--text-primary)',
              margin: 0, lineHeight: 1.2,
              fontWeight: 800, letterSpacing: '-0.02em',
              wordBreak: 'break-word',
            }}>
              {selectedArticle.title}
            </h1>
          </div>
        </div>

        {/* Content + Sidebar — stacks vertically on mobile */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
          gap: '24px',
          alignItems: 'start',
        }}>

          {/* Main Content */}
          <div className="card" style={{
            padding: 'clamp(20px, 4vw, 56px)',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
            minWidth: 0, /* prevents grid blowout */
          }}>
            <p style={{
              margin: '0 0 24px 0',
              fontSize: 'clamp(1rem, 2.5vw, 1.2rem)',
              color: 'var(--text-primary)',
              lineHeight: 1.7, fontWeight: 500,
              wordBreak: 'break-word',
            }}>
              {selectedArticle.content}
            </p>
            <p style={{ margin: '0 0 20px 0', color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: 'clamp(0.9rem, 2vw, 1.05rem)' }}>
              This is a placeholder for the extended content of this article. Once fully implemented, this document will include rich media such as embedded video walkthroughs, interactive diagrams, and detailed step-by-step instructions.
            </p>
            <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: 'clamp(0.9rem, 2vw, 1.05rem)' }}>
              If you have any immediate questions regarding this topic, please use the priority support channel.
            </p>
          </div>

          {/* Right Sidebar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>

            {/* Feedback Widget */}
            {feedbackSubmitted === selectedArticle.title ? (
              <div className="card animate-fade-in" style={{
                padding: '24px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--success)',
                textAlign: 'center',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.1)',
              }}>
                <CheckCircle size={28} color="var(--success)" style={{ margin: '0 auto 12px auto', display: 'block' }} />
                <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 600 }}>Thank you!</h4>
                <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>Your feedback helps us improve.</p>
              </div>
            ) : (
              <div className="card" style={{ padding: '24px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <h4 style={{ margin: '0 0 14px 0', color: 'var(--text-primary)', fontSize: '1rem', fontWeight: 600 }}>Was this helpful?</h4>
                <textarea
                  placeholder="Any additional feedback? (Optional)"
                  value={feedbackComments}
                  onChange={e => setFeedbackComments(e.target.value)}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    padding: '10px 12px', borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)', color: 'var(--text-primary)',
                    fontSize: '0.88rem', minHeight: '72px',
                    marginBottom: '14px', resize: 'vertical',
                    fontFamily: 'inherit',
                  }}
                />
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn-secondary" style={{ flex: 1, padding: '9px' }} onClick={() => submitFeedback(true)}>Yes</button>
                  <button className="btn-secondary" style={{ flex: 1, padding: '9px' }} onClick={() => submitFeedback(false)}>No</button>
                </div>
              </div>
            )}

            {/* Support Widget */}
            <div
              className="card hover-scale"
              style={{
                padding: '24px',
                background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(139, 92, 246, 0.08))',
                border: '1px solid rgba(139, 92, 246, 0.2)',
                cursor: 'pointer',
              }}
              onClick={() => window.open(waLink, '_blank')}
            >
              <Sparkles size={26} color="var(--brand-primary)" style={{ marginBottom: '12px' }} />
              <h4 style={{ margin: '0 0 8px 0', color: 'var(--text-primary)', fontSize: '1.05rem', fontWeight: 700 }}>Need more help?</h4>
              <p style={{ margin: '0 0 18px 0', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Our support agents are available 24/7 to help you configure your dashboard.
              </p>
              <button className="btn-primary" style={{ width: '100%', padding: '11px', fontSize: '0.9rem' }}>Contact Support</button>
            </div>

          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '28px', paddingBottom: '40px' }}>

      <header style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <button
          onClick={() => navigate(-1)}
          style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            background: 'transparent', border: 'none',
            color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 600,
            cursor: 'pointer', padding: 0, alignSelf: 'flex-start',
          }}
        >
          <ArrowLeft size={16} /> Back
        </button>

        {/* Title + Search — wraps on mobile */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <h2 className="dash-header-title" style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: 0, flexWrap: 'wrap' }}>
              <BookOpen size={26} color="var(--brand-primary)" /> Help &amp; Documentation
            </h2>
            <p className="dash-header-subtitle" style={{ margin: '4px 0 0 0' }}>Learn how to make the absolute most of the Selaura Platform.</p>
          </div>

          {/* Search — full width on mobile */}
          <div style={{ position: 'relative', width: '100%', maxWidth: '340px', minWidth: 'min(200px, 100%)' }}>
            <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search guides..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '10px 14px 10px 40px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                fontSize: '0.9rem', color: 'var(--text-primary)',
              }}
            />
          </div>
        </div>
      </header>

      {/* Guide Categories */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {guides.map((section, idx) => {
          const filtered = section.articles.filter(a =>
            a.title.toLowerCase().includes(search.toLowerCase())
          );
          return (
            <div key={idx} className="card" style={{ padding: 'clamp(16px, 3vw, 24px)', background: 'var(--bg-secondary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
                <div style={{
                  width: '100%', maxWidth: '44px', height: '44px', flexShrink: 0,
                  borderRadius: '12px', background: section.bg,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {section.icon}
                </div>
                <h3 style={{ fontSize: 'clamp(1rem, 3vw, 1.25rem)', color: 'var(--text-primary)', margin: 0 }}>
                  {section.category}
                </h3>
              </div>

              {/* Article cards — single column on mobile, auto-fit on wider */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))',
                gap: '12px',
              }}>
                {filtered.map((article, aIdx) => (
                  <button
                    key={aIdx}
                    onClick={() => setSelectedArticle(article)}
                    style={{
                      padding: '14px 16px',
                      background: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '12px',
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center',
                      justifyContent: 'space-between', gap: '12px',
                      textAlign: 'left', width: '100%',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--brand-primary)')}
                    onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border-color)')}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0 }}>
                      <span style={{
                        fontSize: 'clamp(0.88rem, 2.5vw, 0.98rem)',
                        color: 'var(--text-primary)', fontWeight: 600,
                        lineHeight: 1.4,
                        /* prevent long titles overflowing */
                        overflowWrap: 'break-word', wordBreak: 'break-word',
                      }}>
                        {article.title}
                      </span>
                    </div>
                    <ChevronRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                  </button>
                ))}

                {filtered.length === 0 && (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontStyle: 'italic', padding: '8px 0', gridColumn: '1 / -1' }}>
                    No articles match your search.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* CTA Banner */}
      <div className="card" style={{
        padding: 'clamp(20px, 4vw, 32px)',
        textAlign: 'center',
        background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(139, 92, 246, 0.05))',
        border: '1px dashed var(--brand-primary)',
      }}>
        <CheckCircle size={30} color="var(--brand-primary)" style={{ margin: '0 auto 10px auto', display: 'block' }} />
        <h3 style={{ fontSize: 'clamp(1rem, 3vw, 1.2rem)', color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
          Can't find what you're looking for?
        </h3>
        <p style={{ color: 'var(--text-secondary)', margin: '0 0 18px 0', fontSize: 'clamp(0.85rem, 2vw, 0.95rem)', lineHeight: 1.6 }}>
          Our dedicated institution support team is available 24/7 to help you optimize your platform.
        </p>
        <button
          className="btn-primary"
          onClick={() => window.open(waLink, '_blank')}
          style={{ padding: '10px 24px', borderRadius: '8px' }}
        >
          Contact Priority Support
        </button>
      </div>
    </div>
  );
}
