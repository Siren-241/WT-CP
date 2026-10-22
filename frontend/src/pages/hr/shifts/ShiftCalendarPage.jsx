import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import shiftService from '@api/shiftService';
import departmentService from '@api/departmentService';
import { buildPath, ROUTES } from '@router/routes';
import Card from '@components/common/Card';
import Spinner from '@components/feedback/Spinner';
import './ShiftCalendarPage.css';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Fallback mock shift schedule if backend is unpopulated or offline
const MOCK_SHIFTS = [
  { id: '1', title: 'Morning Ops', type: 'morning', day: 2, time: '08:00 - 16:00', department: 'Engineering', assignees: 4 },
  { id: '2', title: 'Support Alpha', type: 'evening', day: 5, time: '16:00 - 00:00', department: 'Customer Support', assignees: 3 },
  { id: '3', title: 'Night Watch', type: 'night', day: 12, time: '00:00 - 08:00', department: 'Operations', assignees: 2 },
  { id: '4', title: 'HR Intake', type: 'morning', day: 15, time: '09:00 - 17:00', department: 'Human Resources', assignees: 5 },
  { id: '5', title: 'Deploy Shift', type: 'night', day: 20, time: '22:00 - 06:00', department: 'DevOps', assignees: 2 },
  { id: '6', title: 'Weekend Support', type: 'morning', day: 26, time: '10:00 - 18:00', department: 'Customer Support', assignees: 3 },
];

export default function ShiftCalendarPage() {
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [shifts, setShifts] = useState(MOCK_SHIFTS);
  const [loading, setLoading] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [deptRes, shiftRes] = await Promise.allSettled([
          departmentService.getDepartments(),
          shiftService.getShifts({ month: month + 1, year }),
        ]);

        if (deptRes.status === 'fulfilled' && Array.isArray(deptRes.value)) {
          setDepartments(deptRes.value);
        }
        if (shiftRes.status === 'fulfilled' && shiftRes.value?.data?.length) {
          setShifts(shiftRes.value.data);
        }
      } catch {
        // Fallback to mock shifts
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [month, year]);

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // Calendar calculations
  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const calendarCells = [];
  // Previous month trailing days
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    calendarCells.push({
      day: prevMonthDays - i,
      isCurrentMonth: false,
    });
  }
  // Current month days
  const today = new Date();
  for (let i = 1; i <= totalDaysInMonth; i++) {
    const isToday =
      today.getDate() === i &&
      today.getMonth() === month &&
      today.getFullYear() === year;
    calendarCells.push({
      day: i,
      isCurrentMonth: true,
      isToday,
    });
  }
  // Next month leading days
  const remainingCells = 42 - calendarCells.length;
  for (let i = 1; i <= remainingCells; i++) {
    calendarCells.push({
      day: i,
      isCurrentMonth: false,
    });
  }

  const filteredShifts = selectedDept
    ? shifts.filter((s) => s.department === selectedDept)
    : shifts;

  return (
    <div className="shift-cal">
      <div className="shift-cal__header">
        <div>
          <h1 className="page-title">Shift Calendar</h1>
          <p className="page-subtitle">View and schedule workforce shifts across departments</p>
        </div>

        <div className="shift-cal__controls">
          <select
            className="form-input form-select"
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>{d.name}</option>
            ))}
          </select>

          <div className="shift-cal__nav-group">
            <button className="btn btn--secondary btn--sm" onClick={prevMonth}>‹</button>
            <span className="shift-cal__month-title">
              {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button className="btn btn--secondary btn--sm" onClick={nextMonth}>›</button>
            <button className="btn btn--ghost btn--sm" onClick={goToToday}>Today</button>
          </div>

          <button
            className="btn btn--primary"
            onClick={() => navigate(ROUTES.HR.SHIFTS)}
          >
            Manage Shifts
          </button>
        </div>
      </div>

      <Card padding="none">
        {loading ? (
          <div style={{ padding: 'var(--space-12)', textAlign: 'center' }}>
            <Spinner center size="lg" />
          </div>
        ) : (
          <div className="shift-cal__grid">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day} className="shift-cal__day-header">
                {day}
              </div>
            ))}

            {calendarCells.map((cell, idx) => {
              const dayShifts = cell.isCurrentMonth
                ? filteredShifts.filter((s) => s.day === cell.day)
                : [];

              return (
                <div
                  key={idx}
                  className={`shift-cal__cell ${!cell.isCurrentMonth ? 'shift-cal__cell--inactive' : ''} ${cell.isToday ? 'shift-cal__cell--today' : ''}`}
                >
                  <div className="shift-cal__cell-top">
                    <span className={`shift-cal__cell-date ${cell.isToday ? 'shift-cal__cell-date--today' : ''}`}>
                      {cell.day}
                    </span>
                    {dayShifts.length > 0 && (
                      <span style={{ fontSize: '10px', color: 'var(--color-text-secondary)' }}>
                        {dayShifts.length} {dayShifts.length === 1 ? 'shift' : 'shifts'}
                      </span>
                    )}
                  </div>

                  {dayShifts.map((shift) => (
                    <div
                      key={shift.id}
                      className={`shift-cal__item shift-cal__item--${shift.type || 'morning'}`}
                      title={`${shift.title} (${shift.time}) — ${shift.assignees} assignees`}
                      onClick={() => navigate(buildPath(ROUTES.HR.SHIFT_ASSIGN, { id: shift.id }))}
                    >
                      <span>{shift.title}</span>
                      <small style={{ opacity: 0.8 }}>👥 {shift.assignees}</small>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
