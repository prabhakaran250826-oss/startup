import React, { useEffect, useState } from 'react';
import { Info, Wallet } from 'lucide-react';
import { paymentsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function EarningsPage() {
  const { user } = useAuth();
  const [data, setData] = useState({ payments: [], summary: { completed: 0, pending: 0, platformFee: 0, gross: 0 } });

  useEffect(() => {
    paymentsApi.list().then(setData).catch(() => {});
  }, []);

  const isBusiness = user?.role === 'business';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">{isBusiness ? 'Project Payments' : 'Earnings & Payouts'}</h1>
        <p className="text-sm text-slate-400">90% goes to the student, 10% supports LEARN TO EARN.</p>
      </div>

      <div className="p-4 rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-200 text-xs flex items-center gap-2">
        <Info className="w-4 h-4 flex-shrink-0 text-cyan-400" />
        <span><strong>Demo Transactions Notice:</strong> All payments shown below are simulated demo transactions. Real payment gateway integration is ready for production.</span>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="s2e-card s2e-3d rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-400">{isBusiness ? 'Completed Payments' : 'Total Earned (90%)'}</p>
          <p className="text-3xl font-extrabold text-emerald-400 mt-1">₹{data.summary.completed.toLocaleString()}</p>
        </div>
        <div className="s2e-card s2e-3d rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-400">Pending Escrow</p>
          <p className="text-3xl font-extrabold text-amber-400 mt-1">₹{data.summary.pending.toLocaleString()}</p>
        </div>
        <div className="s2e-card s2e-3d rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-400">Platform Service Fee (10%)</p>
          <p className="text-3xl font-extrabold text-cyan-400 mt-1">₹{data.summary.platformFee.toLocaleString()}</p>
        </div>
      </div>

      <div className="s2e-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center gap-2 font-extrabold text-sm text-white">
          <Wallet className="w-4 h-4 text-cyan-400" /> Payment History (Demo)
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-900/80 text-slate-400 text-left">
              <tr>
                <th className="p-3">Project</th>
                <th className="p-3">{isBusiness ? 'Student' : 'Client'}</th>
                <th className="p-3">Gross</th>
                <th className="p-3">Student (90%)</th>
                <th className="p-3">Fee (10%)</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {!data.payments.length ? (
                <tr><td colSpan={6} className="p-6 text-center text-slate-400">No payment records yet.</td></tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-bold text-white">{p.project_title}</td>
                    <td className="p-3 text-slate-300">{isBusiness ? p.student_name : p.business_name}</td>
                    <td className="p-3 text-slate-300">₹{Number(p.gross_amount).toLocaleString()}</td>
                    <td className="p-3 font-bold text-emerald-400">₹{Number(p.student_amount).toLocaleString()}</td>
                    <td className="p-3 text-slate-400">₹{Number(p.platform_fee).toLocaleString()}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full font-bold capitalize ${p.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                        {p.status} (Demo)
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
