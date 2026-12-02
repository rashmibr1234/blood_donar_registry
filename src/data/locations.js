export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const AVAILABILITY_OPTIONS = [
  'Available',
  'Temporarily Unavailable',
  'Recently Donated',
];

export const URGENCY_OPTIONS = ['Critical', 'Urgent', 'Standard'];

export const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'];

export const STATE_DISTRICTS = {
  Karnataka: [
    'Bagalkot',
    'Ballari',
    'Belagavi',
    'Bengaluru Rural',
    'Bengaluru Urban',
    'Bidar',
    'Chamarajanagar',
    'Chikkaballapura',
    'Chikkamagaluru',
    'Chitradurga',
    'Dakshina Kannada',
    'Davanagere',
    'Dharwad',
    'Gadag',
    'Hassan',
    'Haveri',
    'Kalaburagi',
    'Kodagu',
    'Kolar',
    'Koppal',
    'Mandya',
    'Mysuru',
    'Raichur',
    'Ramanagara',
    'Shivamogga',
    'Tumakuru',
    'Udupi',
    'Uttara Kannada',
    'Vijayapura',
    'Vijayanagara',
    'Yadgir',
  ],
  Maharashtra: [
    'Mumbai City',
    'Mumbai Suburban',
    'Pune',
    'Nagpur',
    'Nashik',
    'Thane',
    'Aurangabad',
  ],
  'Tamil Nadu': [
    'Chennai',
    'Coimbatore',
    'Madurai',
    'Tiruchirappalli',
    'Salem',
    'Vellore',
  ],
  Telangana: ['Hyderabad', 'Rangareddy', 'Warangal', 'Nizamabad', 'Khammam'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada (NTR)', 'Guntur', 'Tirupati', 'Kurnool'],
  Delhi: ['New Delhi', 'Central Delhi', 'South Delhi', 'North Delhi', 'East Delhi', 'West Delhi'],
  Kerala: ['Thiruvananthapuram', 'Ernakulam', 'Kozhikode', 'Thrissur', 'Kannur'],
  Gujarat: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar'],
  'West Bengal': ['Kolkata', 'Howrah', 'North 24 Parganas', 'Darjeeling', 'Siliguri'],
  'Uttar Pradesh': ['Lucknow', 'Noida (Gautam Buddha Nagar)', 'Kanpur Nagar', 'Varanasi', 'Agra'],
  Rajasthan: ['Jaipur', 'Udaipur', 'Jodhpur', 'Kota', 'Ajmer'],
};

export const STATES = Object.keys(STATE_DISTRICTS);

// Who can donate to whom
export const BLOOD_COMPATIBILITY = [
  { group: 'O-', canDonateTo: ['All Groups (Universal Donor)'], canReceiveFrom: ['O-'] },
  { group: 'O+', canDonateTo: ['O+', 'A+', 'B+', 'AB+'], canReceiveFrom: ['O-', 'O+'] },
  { group: 'A-', canDonateTo: ['A-', 'A+', 'AB-', 'AB+'], canReceiveFrom: ['O-', 'A-'] },
  { group: 'A+', canDonateTo: ['A+', 'AB+'], canReceiveFrom: ['O-', 'O+', 'A-', 'A+'] },
  { group: 'B-', canDonateTo: ['B-', 'B+', 'AB-', 'AB+'], canReceiveFrom: ['O-', 'B-'] },
  { group: 'B+', canDonateTo: ['B+', 'AB+'], canReceiveFrom: ['O-', 'O+', 'B-', 'B+'] },
  { group: 'AB-', canDonateTo: ['AB-', 'AB+'], canReceiveFrom: ['O-', 'A-', 'B-', 'AB-'] },
  { group: 'AB+', canDonateTo: ['AB+'], canReceiveFrom: ['All Groups (Universal Recipient)'] },
];

export function isDonationEligibleByDate(lastDonationDate) {
  if (!lastDonationDate) return { eligible: true, daysRemaining: 0 };
  const parsed = new Date(lastDonationDate);
  if (Number.isNaN(parsed.getTime())) return { eligible: true, daysRemaining: 0 };
  const diffDays = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  const cooldownDays = 90;
  if (diffDays >= cooldownDays) {
    return { eligible: true, daysRemaining: 0 };
  }
  return { eligible: false, daysRemaining: cooldownDays - diffDays };
}
