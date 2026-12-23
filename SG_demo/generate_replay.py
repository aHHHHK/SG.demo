"""Generate a dashboard time series from one of the SG experiments."""
import argparse
import json
from pathlib import Path
from types import SimpleNamespace

from twin_baseline import BaselineTwin, PROFILES, SG_qs, SG_tem, solver_factory, value
import SG_level


def open_loop(profile):
    spec = PROFILES[profile]
    args = SimpleNamespace(duration=spec['duration'], step_time=spec['step_time'])
    if profile == 'SG_tem':
        model = SG_qs.make_model(0, args)
        for t in model.t:
            model.SG1.t_av[t].fix(299.75 + (1.988 if t > args.step_time else 0))
        SG_tem.use_log_mean_heat_transfer(model, 16.)
    else:
        model = (SG_level if profile == 'SG_level' else SG_qs).make_model(.01, args)
    SG_qs.solve(solver_factory(), model, profile)
    sg = model.SG1
    for t in range(spec['trim'], args.duration + 1):
        row = [value(getattr(sg, name)[t]) for name in
               ('P', 'Level', 'qf', 'qs', 'Q', 'ts', 'Vwt', 'Vsd', 'ar', 'av_', 'qr', 'Vwd', 'tff', 't_av')]
        yield row + [value((sg.Vwd[t] + sg.Vsd[t]) / sg.Ad)]


def closed_loop(profile):
    twin = BaselineTwin(profile)
    for t in range(twin.spec['duration'] + 1):
        if t:
            # The batch run aborts on solver failure, so no per-step rollback copy is needed.
            controls = twin._scheduled()
            twin._advance(controls)
            twin.controls = controls
        s = twin.snapshot()
        state, inputs, derived = s['state'], s['inputs'], s['derived']
        yield [state['P'], derived['level'], inputs['q_f'], inputs['q_s'],
               derived['heat_kw'], derived['temperature'], state['V_wt'], state['V_sd'],
               state['alpha_r'], derived['alpha_bar_v'], derived['circulation'],
               derived['V_wd'], inputs['t_f'], inputs['t_av'], derived['mixture_height'],
               s['controls']['setpoint']]
        if t % 100 == 0:
            print(profile, t, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('profile', choices=PROFILES)
    profile = parser.parse_args().profile
    run = open_loop if PROFILES[profile]['family'] == 'open' else closed_loop
    lines = [json.dumps([round(v, 8) for v in row], allow_nan=False, separators=(',', ':'))
             for row in run(profile)]
    name = 'sg-run' if profile == 'SG_qs' else profile
    path = Path(__file__).parent / 'web' / (name + '.json')
    path.write_text('[' + ',\n'.join(lines) + ']\n', encoding='utf-8')
    print(profile, len(lines), 'samples')
