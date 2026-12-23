import React from 'react';
import { Box, Card, Typography } from '@mui/material';

interface MetricCardProps {
  title: string;
  value: string | number;
  note: string;
  icon?: React.ReactNode;
  variant?: 'navy' | 'light';
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  note,
  icon,
  variant = 'navy',
}) => {
  const isNavy = variant === 'navy';
  return (
    <Card
      sx={{
        p: 2.25,
        position: 'relative',
        overflow: 'hidden',
        ...(isNavy
          ? {
              background: 'linear-gradient(145deg, #102C50 0%, #173E68 62%, #246AA7 100%)',
              borderColor: '#244F7B',
              color: '#FFFFFF',
            }
          : {
              background: '#FFFFFF',
              borderColor: '#E2E9F1',
              color: '#172B42',
            }),
      }}
    >
      {isNavy && (
        <Box
          sx={{
            position: 'absolute',
            width: 120,
            height: 120,
            borderRadius: '50%',
            right: -42,
            top: -50,
            backgroundColor: 'rgba(255,255,255,0.06)',
            pointerEvents: 'none',
          }}
        />
      )}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 600, color: isNavy ? '#D3E6F7' : '#64748B' }}>
          {title}
        </Typography>
        {icon && (
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2.2,
              display: 'grid',
              placeItems: 'center',
              backgroundColor: isNavy ? 'rgba(255,255,255,0.14)' : '#EAF4FC',
              color: isNavy ? '#FFFFFF' : '#246AA7',
            }}
          >
            {icon}
          </Box>
        )}
      </Box>
      <Typography sx={{ fontSize: { xs: 24, sm: 28 }, fontWeight: 800, letterSpacing: '-0.6px', my: 1 }}>
        {value}
      </Typography>
      <Typography sx={{ fontSize: 11, color: isNavy ? '#B8D1E8' : '#64748B' }}>{note}</Typography>
    </Card>
  );
};
