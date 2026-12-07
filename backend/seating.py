"""AirLab reference cabins; capacities match Oracle, fittings are illustrative."""
from fastapi import HTTPException

CABINS = {
    'Airbus A320': dict(code='A320',capacity=180,columns='ABCDEF',rows=30,length=37.57,span=34.10,wing_rows=[11,18],exit_rows=[12,13],reference='https://www.aircraft.airbus.com/en/aircraft/a320-family/a320ceo'),
    'Airbus A321': dict(code='A321',capacity=220,columns='ABCDEF',rows=37,length=44.51,span=34.10,wing_rows=[15,23],exit_rows=[10,24],reference='https://www.aircraft.airbus.com/en/aircraft/a320-family/a321ceo'),
    'Boeing 737': dict(code='B738',capacity=189,columns='ABCDEF',rows=32,length=39.47,span=35.80,wing_rows=[13,21],exit_rows=[16,17],reference='https://www.boeing.com/commercial/737ng'),
    'Embraer 190': dict(code='E190',capacity=100,columns='ACDF',rows=25,length=36.24,span=28.72,wing_rows=[10,17],exit_rows=[12],reference='https://belarus.klm.com/en/information/travel-class-extra-options/aircraft-types/embraer-190'),
}


def cabin_layout(model, capacity):
    spec = CABINS.get(model)
    if not spec or spec['capacity'] != capacity:
        raise HTTPException(409, 'Схема мест для этого самолёта недоступна.')
    seats = []
    for row in range(1, spec['rows'] + 1):
        letters = spec['columns']
        if spec['code'] == 'B738' and row == 1:
            letters = 'ABC'
        if spec['code'] == 'A321' and row == 37:
            letters = 'ABEF'
        for letter in letters:
            seats.append(dict(number=f'{row}{letter}',row=row,letter=letter,
                position='window' if letter in 'AF' else 'aisle' if letter in 'CD' or (spec['code']=='A321' and row==37) else 'middle',
                zone='front' if row <= spec['rows']/3 else 'rear' if row > spec['rows']*2/3 else 'middle',
                wing=spec['wing_rows'][0] <= row <= spec['wing_rows'][1],
                exit=row in spec['exit_rows'],near_service=row <= 2 or row >= spec['rows']-1))
    return dict(spec,model=model,seats=seats,educational=True)


def seat_inventory(cursor, flight_id, layout):
    cursor.execute("SELECT seat_no FROM BARRY.A9_TICKETS WHERE flight_id=:fid AND status<>'CANCELLED'",fid=flight_id)
    allocated = [row[0] for row in cursor.fetchall()]
    occupied = {seat for seat in allocated if seat is not None}
    return dict(layout,remaining=max(0,layout['capacity']-len(allocated)),unassigned=allocated.count(None),
                seats=[dict(seat,occupied=seat['number'] in occupied) for seat in layout['seats']])
