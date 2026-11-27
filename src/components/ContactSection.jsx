import React, { useState } from 'react';
import { Mail, Phone, MapPin, Send, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';

export default function ContactSection() {
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' });
    }
  };

  const validate = () => {
    const err = {};
    if (!formData.name.trim()) err.name = 'Name is required.';
    if (!formData.email.trim()) {
      err.email = 'Email is required.';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      err.email = 'Invalid email address.';
    }
    if (!formData.message.trim()) err.message = 'Message is required.';
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      // Simulate submission success and log to console/localStorage
      const contactMessages = JSON.parse(localStorage.getItem('3xmag_contacts') || '[]');
      contactMessages.push({
        ...formData,
        id: `MSG-${Date.now()}`,
        date: new Date().toISOString()
      });
      localStorage.setItem('3xmag_contacts', JSON.stringify(contactMessages));

      setSubmitted(true);
      setFormData({ name: '', email: '', message: '' });
      setTimeout(() => {
        setSubmitted(false);
      }, 5000);
    }
  };

  return (
    <section className="contact-section-collapsible container">
      <div className="collapsible-card card">
        <button 
          onClick={() => setIsOpen(!isOpen)} 
          className="collapsible-trigger-btn"
          aria-expanded={isOpen}
        >
          <div className="trigger-text-wrapper">
            <span className="trigger-badge">Project enquiry</span>
            <h3>What do you need to understand about your site?</h3>
            <p>Tell us the objective, general location and intended timeline.</p>
          </div>
          <div className="trigger-icon-wrapper">
            {isOpen ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
          </div>
        </button>

        {isOpen && (
          <div className="collapsible-content animate-fade-in">
            <div className="collapsible-grid">
              {/* Form Side */}
              <div className="collapsible-form-wrapper">
                {submitted ? (
                  <div className="message-success-toast">
                    <CheckCircle className="toast-success-icon" size={32} />
                    <div>
                      <h4>Enquiry received</h4>
                      <p>Your enquiry has been received. Our team will review the details and contact you to discuss next steps.</p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="collapsible-form">
                    <div className="form-row-2">
                      <div className="form-field">
                        <label htmlFor="col-name" className="required-label">Your Name</label>
                        <input
                          type="text"
                          id="col-name"
                          name="name"
                          value={formData.name}
                          onChange={handleInputChange}
                          className={`form-input ${errors.name ? 'has-error' : ''}`}
                          placeholder="Your name"
                        />
                        {errors.name && <span className="error-text">{errors.name}</span>}
                      </div>

                      <div className="form-field">
                        <label htmlFor="col-email" className="required-label">Email Address</label>
                        <input
                          type="email"
                          id="col-email"
                          name="email"
                          value={formData.email}
                          onChange={handleInputChange}
                          className={`form-input ${errors.email ? 'has-error' : ''}`}
                          placeholder="name@company.com"
                        />
                        {errors.email && <span className="error-text">{errors.email}</span>}
                      </div>
                    </div>

                    <div className="form-field">
                      <label htmlFor="col-msg" className="required-label">Message</label>
                      <textarea
                        id="col-msg"
                        name="message"
                        value={formData.message}
                        onChange={handleInputChange}
                        rows="3"
                        className={`form-textarea ${errors.message ? 'has-error' : ''}`}
                        placeholder="For an initial enquiry, do not include sensitive site coordinates, restricted information or confidential technical files."
                      ></textarea>
                      {errors.message && <span className="error-text">{errors.message}</span>}
                    </div>

                    <button type="submit" className="btn btn-primary btn-sm submit-btn">
                      Send Message <Send size={14} />
                    </button>
                  </form>
                )}
              </div>

              {/* Direct Info Side */}
              <div className="collapsible-info-wrapper">
                <h4>Contact</h4>
                <p className="directory-desc">
                  Skip the intake queue if you are working under federal research grants, restricted military ranges, or active exploration grid timelines.
                </p>
                <ul className="directory-list">
                  <li>
                    <Mail size={16} />
                    <div>
                      <span className="dir-label">Email Support</span>
                      <a href="mailto:pablo@3xmag.ca" className="dir-val">pablo@3xmag.ca</a>
                    </div>
                  </li>
                  <li>
                    <Phone size={16} />
                    <div>
                      <span className="dir-label">Industries</span>
                      <span className="dir-val">Mining & Energy · Defence · Environmental Monitoring</span>
                    </div>
                  </li>
                  <li>
                    <MapPin size={16} />
                    <div>
                      <span className="dir-label">Location</span>
                      <span className="dir-val">Ottawa, Canada</span>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
